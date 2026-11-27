'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { registrarDecisionDirector } from '@/utils/auditLogger'

// Helper para validar rol de director o admin
async function getAuthenticatedUserRole(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabase
    .from('usuarios')
    .select('id, nombre_completo, rol')
    .eq('id', user.id)
    .single()

  const rolEfectivo = profile?.rol?.toLowerCase() || 'operador'

  return {
    user,
    profile,
    rolReal: profile?.rol?.toLowerCase() || 'operador',
    rolEfectivo,
    isSimulatingDirector: false
  }
}

/**
 * Carga todos los conjuntos de datos requeridos para el módulo de Auditoría Integral
 */
export async function getAuditoriaData() {
  const supabase = await createClient()
  const authInfo = await getAuthenticatedUserRole(supabase)

  if (!authInfo || !['admin', 'director'].includes(authInfo.rolEfectivo)) {
    return { authorized: false, error: 'Acceso denegado. Este módulo es exclusivo para el Director y Administrador.' }
  }

  // 1. Bitácora de Decisiones del Director ("¿Quién vigila al que vigila?")
  // EXCLUSIVO PARA EL ROL ADMIN por principio de imparcialidad e independencia (ISO/IEC 17025 Cláusula 4.1 y 8.4)
  let decisionesDirector: any[] = []
  if (authInfo.rolEfectivo === 'admin') {
    const { data } = await supabase
      .from('auditoria_resultados')
      .select('*')
      .not('accion', 'like', 'LIMS_ENTITY:%')
      .not('accion', 'like', 'SISLAB_ENTITY:%')
      .order('created_at', { ascending: false })
    decisionesDirector = data || []
  }

  // 2. Bitácora de Eliminaciones Forenses
  const { data: eliminacionesData } = await supabase
    .from('auditoria_eliminaciones')
    .select('*')
    .order('fecha_eliminacion', { ascending: false })

  // 3. Diccionario de usuarios para enriquecer logs
  const { data: usuariosData } = await supabase
    .from('usuarios')
    .select('id, nombre_completo, email, rol, estado, created_at')

  const userMap = new Map((usuariosData || []).map(u => [u.id, u]))

  const eliminacionesEnriquecidas = (eliminacionesData || []).map(log => ({
    ...log,
    usuario_info: userMap.get(log.eliminado_por) || { nombre_completo: 'Usuario Desconocido', rol: 'N/A', email: '' }
  }))

  // 4. BANDEJA DE APROBACIONES PENDIENTES DEL DIRECTOR
  // a) Muestras completadas pendientes de aprobación final
  const { data: muestrasPendientes } = await supabase
    .from('muestras')
    .select(`
      id,
      codigo_interno,
      id_monitoreo,
      fecha_recoleccion,
      tipo_envase,
      metricas,
      estado,
      aprobada,
      created_at,
      nombre_muestra,
      estaciones_monitoreo (id, nombre, tipo_matriz),
      usuarios!muestras_analista_id_fkey (id, nombre_completo, rol)
    `)
    .eq('estado', 'completada')
    .or('aprobada.is.null,aprobada.eq.false')
    .order('created_at', { ascending: false })

  // b) Salidas de almacén / Kardex pendientes
  const { data: kardexPendientes } = await supabase
    .from('inventario_kardex')
    .select(`
      id,
      inventario_id,
      tipo_movimiento,
      cantidad,
      fecha,
      hora,
      proposito,
      solicitante_id,
      estado,
      notas,
      created_at,
      inventario (nombre, codigo_interno, unidad_medida, lote)
    `)
    .eq('estado', 'pendiente')
    .eq('tipo_movimiento', 'salida')
    .order('created_at', { ascending: false })

  const kardexPendientesEnriquecidos = (kardexPendientes || []).map(k => ({
    ...k,
    solicitante_info: userMap.get(k.solicitante_id) || { nombre_completo: 'Solicitante Desconocido' }
  }))

  // c) Retesteos pendientes de aprobación
  const { data: retesteosPendientes } = await supabase
    .from('inventario_retesteos')
    .select(`
      id,
      inventario_id,
      solicitado_por_id,
      descripcion_proceso,
      fecha_ensayo,
      estado,
      ejecutor_nombre,
      ejecutor_rol,
      fecha_creacion,
      inventario (nombre, codigo_interno, lote, fecha_vencimiento)
    `)
    .eq('estado', 'pendiente')
    .order('fecha_creacion', { ascending: false })

  const retesteosPendientesEnriquecidos = (retesteosPendientes || []).map(r => ({
    ...r,
    solicitante_info: userMap.get(r.solicitado_por_id) || { nombre_completo: r.ejecutor_nombre || 'Analista' }
  }))

  // d) Usuarios pendientes de aprobación
  const usuariosPendientes = (usuariosData || []).filter(u => u.estado === 'pendiente')

  // 5. MOVIMIENTOS INTEGRALES DE KARDEX (Historial de Entradas y Salidas)
  const { data: todosKardex } = await supabase
    .from('inventario_kardex')
    .select(`
      id,
      inventario_id,
      tipo_movimiento,
      cantidad,
      fecha,
      hora,
      proposito,
      solicitante_id,
      aprobado_por_id,
      estado,
      notas,
      created_at,
      inventario (nombre, codigo_interno, unidad_medida, lote)
    `)
    .order('created_at', { ascending: false })
    .limit(200)

  const kardexHistorialEnriquecido = (todosKardex || []).map(k => ({
    ...k,
    solicitante_info: userMap.get(k.solicitante_id) || { nombre_completo: 'N/A' },
    aprobador_info: userMap.get(k.aprobado_por_id) || (k.aprobado_por_id ? { nombre_completo: 'Director' } : null)
  }))

  // 6. HISTORIAL DE ACCESOS Y TIEMPO DE USO (Control de Sesiones ISO 17025)
  const { obtenerHistorialSesiones } = await import('@/utils/sessionLogger')
  const sesionesAcceso = await obtenerHistorialSesiones()

  return {
    authorized: true,
    currentUser: {
      id: authInfo.user.id,
      nombre: authInfo.profile?.nombre_completo || authInfo.user.email,
      rolReal: authInfo.rolReal,
      rolEfectivo: authInfo.rolEfectivo,
      isSimulatingDirector: authInfo.isSimulatingDirector
    },
    decisionesDirector: decisionesDirector || [],
    eliminaciones: eliminacionesEnriquecidas,
    usuarios: usuariosData || [],
    aprobacionesPendientes: {
      muestras: muestrasPendientes || [],
      salidasKardex: kardexPendientesEnriquecidos,
      retesteos: retesteosPendientesEnriquecidos,
      usuarios: usuariosPendientes
    },
    historialMovimientos: kardexHistorialEnriquecido,
    sesionesAcceso: sesionesAcceso || []
  }
}

/**
 * Acción exclusiva para el Administrador: Cerrar sesión inactiva huérfana
 * El Director y demás roles tienen permiso de SOLO LECTURA estricta.
 */
export async function cerrarSesionInactivaAdmin(sesionId: string) {
  const supabase = await createClient()
  const authInfo = await getAuthenticatedUserRole(supabase)

  if (!authInfo || authInfo.rolReal !== 'admin') {
    return { 
      success: false, 
      error: 'Acceso denegado. Solo el Administrador del Sistema tiene facultades para gestionar o cerrar sesiones. El Director y demás roles tienen permiso de solo lectura inmutable.' 
    }
  }

  const { registrarSalidaSesion } = await import('@/utils/sessionLogger')
  await registrarSalidaSesion(sesionId)

  revalidatePath('/auditoria')
  return { success: true }
}

/**
 * Asegura que el usuario autenticado tenga una sesión activa registrada
 * Se ejecuta legalmente como Server Action
 */
export async function asegurarSesionActiva() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { active: false }

  const cookieStore = await cookies()
  const sesionIdExistente = cookieStore.get('lims_session_id')?.value

  if (sesionIdExistente) {
    const { verificarSesionActivaValida } = await import('@/utils/sessionLogger')
    const esValida = await verificarSesionActivaValida(sesionIdExistente, user.id)
    if (!esValida) {
      await supabase.auth.signOut()
      cookieStore.delete('lims_session_id')
      return { displaced: true }
    }
    return { active: true, sesionId: sesionIdExistente }
  }

  const { data: profile } = await supabase
    .from('usuarios')
    .select('rol, nombre_completo')
    .eq('id', user.id)
    .single()

  const { registrarIngresoSesion } = await import('@/utils/sessionLogger')
  const sesionId = await registrarIngresoSesion({
    usuarioId: user.id,
    usuarioNombre: profile?.nombre_completo || user.email || 'Usuario',
    usuarioRol: profile?.rol || 'operador',
    email: user.email,
    dispositivo: 'Navegador Web',
    ipAddress: '127.0.0.1'
  })

  cookieStore.set('lims_session_id', sesionId, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7
  })

  return { active: true, sesionId }
}

/**
 * Aprobación Directa de Muestra por parte del Director
 */
export async function aprobarMuestraDesdeAuditoria(muestraId: string, justificacion?: string) {
  const supabase = await createClient()
  const authInfo = await getAuthenticatedUserRole(supabase)

  if (!authInfo || !['admin', 'director'].includes(authInfo.rolEfectivo)) {
    return { success: false, error: 'Acción no autorizada. Exclusivo para el Director.' }
  }

  // 1. Obtener la muestra
  const { data: muestra, error: fetchErr } = await supabase
    .from('muestras')
    .select('id, codigo_interno, id_monitoreo, metricas, estado')
    .eq('id', muestraId)
    .single()

  if (fetchErr || !muestra) return { success: false, error: 'Muestra no encontrada.' }

  // Marcar ensayos como aprobados
  const metricas = { ...(muestra.metricas as any || {}) }
  Object.keys(metricas).forEach(k => {
    if (metricas[k]?.asignado) {
      metricas[k].aprobado = true
      metricas[k].fecha_aprobacion = new Date().toISOString()
      metricas[k].observaciones = null
    }
  })
  metricas['_fecha_aprobacion'] = new Date().toISOString()

  // 2. Actualizar estado en base de datos
  const { error: updErr } = await supabase
    .from('muestras')
    .update({
      aprobada: true,
      estado: 'completada',
      metricas
    })
    .eq('id', muestraId)

  if (updErr) return { success: false, error: updErr.message }

  // 3. Registrar decisión inmutable de Director (ISO 17025)
  await registrarDecisionDirector({
    id_monitoreo: muestra.id_monitoreo || muestra.codigo_interno || muestraId,
    usuario_id: authInfo.user.id,
    usuario_nombre: authInfo.profile?.nombre_completo || 'Director Técnico',
    usuario_rol: authInfo.rolEfectivo,
    accion: 'APROBACION_TOTAL',
    detalles: {
      modulo: 'ENSAYOS',
      tipo_decision: 'APROBACION',
      entidad_codigo: muestra.codigo_interno || muestra.id_monitoreo || 'Muestra',
      entidad_id: muestraId,
      justificacion: justificacion || 'Aprobación definitiva de resultados autorizada por Dirección Técnica',
      es_simulacion: authInfo.isSimulatingDirector,
      normativa: 'ISO/IEC 17025:2017 Cláusula 7.8 (Emisión de informes y autorización técnica)'
    }
  })

  revalidatePath('/auditoria')
  revalidatePath('/revision')
  revalidatePath('/ensayos')
  revalidatePath('/reportes')
  return { success: true }
}

/**
 * Rechazo de Muestra por parte del Director (se devuelve al analista)
 */
export async function rechazarMuestraDesdeAuditoria(muestraId: string, motivo: string) {
  const supabase = await createClient()
  const authInfo = await getAuthenticatedUserRole(supabase)

  if (!authInfo || !['admin', 'director'].includes(authInfo.rolEfectivo)) {
    return { success: false, error: 'Acción no autorizada. Exclusivo para el Director.' }
  }

  if (!motivo || motivo.trim().length < 5) {
    return { success: false, error: 'Debe ingresar un motivo técnico justificado para el rechazo (mínimo 5 caracteres).' }
  }

  const { data: muestra, error: fetchErr } = await supabase
    .from('muestras')
    .select('id, codigo_interno, id_monitoreo, metricas')
    .eq('id', muestraId)
    .single()

  if (fetchErr || !muestra) return { success: false, error: 'Muestra no encontrada.' }

  const metricas = { ...(muestra.metricas as any || {}) }
  Object.keys(metricas).forEach(k => {
    if (metricas[k]?.asignado) {
      metricas[k].aprobado = false
      metricas[k].observaciones = motivo
      delete metricas[k].fecha_aprobacion
    }
  })
  delete metricas['_fecha_aprobacion']

  // Devolver al analista (en_analisis)
  const { error: updErr } = await supabase
    .from('muestras')
    .update({
      aprobada: false,
      estado: 'en_analisis',
      metricas
    })
    .eq('id', muestraId)

  if (updErr) return { success: false, error: updErr.message }

  // Registrar auditoría de rechazo
  await registrarDecisionDirector({
    id_monitoreo: muestra.id_monitoreo || muestra.codigo_interno || muestraId,
    usuario_id: authInfo.user.id,
    usuario_nombre: authInfo.profile?.nombre_completo || 'Director Técnico',
    usuario_rol: authInfo.rolEfectivo,
    accion: 'RECHAZO_TOTAL',
    detalles: {
      modulo: 'ENSAYOS',
      tipo_decision: 'RECHAZO',
      entidad_codigo: muestra.codigo_interno || muestra.id_monitoreo || 'Muestra',
      entidad_id: muestraId,
      justificacion: motivo,
      motivo_rechazo: motivo,
      es_simulacion: authInfo.isSimulatingDirector,
      normativa: 'ISO/IEC 17025:2017 Cláusula 7.8 / 7.10 (Gestión de trabajo no conforme)'
    }
  })

  revalidatePath('/auditoria')
  revalidatePath('/revision')
  revalidatePath('/ensayos')
  return { success: true }
}

/**
 * Aprobación o Rechazo de Salida de Kardex desde Auditoría
 */
export async function resolverSalidaDesdeAuditoria(kardexId: string, aprobar: boolean, justificacion?: string) {
  const supabase = await createClient()
  const authInfo = await getAuthenticatedUserRole(supabase)

  if (!authInfo || !['admin', 'director'].includes(authInfo.rolEfectivo)) {
    return { success: false, error: 'Acción no autorizada. Exclusivo para el Director.' }
  }

  const { data: kardex, error: fetchErr } = await supabase
    .from('inventario_kardex')
    .select('*, inventario(nombre, codigo_interno, cantidad_stock)')
    .eq('id', kardexId)
    .single()

  if (fetchErr || !kardex) return { success: false, error: 'Movimiento no encontrado.' }

  if (!aprobar) {
    const { error: updErr } = await supabase
      .from('inventario_kardex')
      .update({
        estado: 'rechazada',
        aprobado_por_id: authInfo.user.id
      })
      .eq('id', kardexId)

    if (updErr) return { success: false, error: updErr.message }
  } else {
    const stockActual = (kardex as any).inventario?.cantidad_stock ?? 0
    const nuevoStock = stockActual - kardex.cantidad
    if (nuevoStock < 0) {
      return { success: false, error: 'Stock insuficiente para autorizar esta salida.' }
    }

    // Descontar inventario
    const { error: stockErr } = await supabase
      .from('inventario')
      .update({ cantidad_stock: nuevoStock })
      .eq('id', kardex.inventario_id)

    if (stockErr) return { success: false, error: stockErr.message }

    const { error: updErr } = await supabase
      .from('inventario_kardex')
      .update({
        estado: 'aprobada',
        aprobado_por_id: authInfo.user.id
      })
      .eq('id', kardexId)

    if (updErr) return { success: false, error: updErr.message }
  }

  const itemNombre = (kardex as any).inventario?.nombre || 'Insumo'
  const itemCodigo = (kardex as any).inventario?.codigo_interno || kardex.inventario_id

  // Auditoría
  await registrarDecisionDirector({
    id_monitoreo: `KDX-${kardexId.slice(0, 8)}`,
    usuario_id: authInfo.user.id,
    usuario_nombre: authInfo.profile?.nombre_completo || 'Director Técnico',
    usuario_rol: authInfo.rolEfectivo,
    accion: aprobar ? 'APROBACION_SALIDA_KARDEX' : 'RECHAZO_SALIDA_KARDEX',
    detalles: {
      modulo: 'INVENTARIO',
      tipo_decision: aprobar ? 'APROBACION' : 'RECHAZO',
      entidad_codigo: `${itemNombre} (${itemCodigo})`,
      entidad_id: kardexId,
      justificacion: justificacion || (aprobar ? `Autorizada salida de ${kardex.cantidad} unidades` : 'Rechazada salida de insumo'),
      cantidad: kardex.cantidad,
      proposito: kardex.proposito,
      es_simulacion: authInfo.isSimulatingDirector,
      normativa: 'ISO/IEC 17025:2017 Cláusula 6.4 (Control de reactivos e insumos críticos)'
    }
  })

  revalidatePath('/auditoria')
  revalidatePath('/inventario')
  return { success: true }
}

/**
 * Aprobación o Rechazo de Retesteo desde Auditoría
 */
export async function resolverRetesteoDesdeAuditoria(retesteoId: string, aprobar: boolean, justificacion?: string) {
  const supabase = await createClient()
  const authInfo = await getAuthenticatedUserRole(supabase)

  if (!authInfo || !['admin', 'director'].includes(authInfo.rolEfectivo)) {
    return { success: false, error: 'Acción no autorizada. Exclusivo para el Director.' }
  }

  const { data: retesteo, error: fetchErr } = await supabase
    .from('inventario_retesteos')
    .select('*, inventario(nombre, codigo_interno)')
    .eq('id', retesteoId)
    .single()

  if (fetchErr || !retesteo) return { success: false, error: 'Retesteo no encontrado.' }

  const estado = aprobar ? 'aprobado' : 'rechazado'
  const { error: updErr } = await supabase
    .from('inventario_retesteos')
    .update({
      estado,
      aprobado_por_id: authInfo.user.id,
      fecha_aprobacion: new Date().toISOString()
    })
    .eq('id', retesteoId)

  if (updErr) return { success: false, error: updErr.message }

  if (aprobar) {
    await supabase
      .from('inventario')
      .update({ fecha_retesteo: null })
      .eq('id', retesteo.inventario_id)
  }

  const itemNombre = (retesteo as any).inventario?.nombre || 'Insumo'
  const itemCodigo = (retesteo as any).inventario?.codigo_interno || retesteo.inventario_id

  await registrarDecisionDirector({
    id_monitoreo: `RET-${retesteoId.slice(0, 8)}`,
    usuario_id: authInfo.user.id,
    usuario_nombre: authInfo.profile?.nombre_completo || 'Director Técnico',
    usuario_rol: authInfo.rolEfectivo,
    accion: aprobar ? 'APROBACION_RETESTEO' : 'RECHAZO_RETESTEO',
    detalles: {
      modulo: 'RETESTEOS',
      tipo_decision: aprobar ? 'APROBACION' : 'RECHAZO',
      entidad_codigo: `${itemNombre} (${itemCodigo})`,
      entidad_id: retesteoId,
      justificacion: justificacion || (aprobar ? 'Aprobada extensión de vigencia del insumo' : 'Rechazado ensayo de retesteo'),
      es_simulacion: authInfo.isSimulatingDirector,
      normativa: 'ISO/IEC 17025:2017 Cláusula 6.4 (Control de reactivos)'
    }
  })

  revalidatePath('/auditoria')
  revalidatePath('/inventario')
  return { success: true }
}

/**
 * Aprobación y Activación de Usuario desde Auditoría
 */
export async function autorizarUsuarioDesdeAuditoria(usuarioId: string, rolAsignado?: string) {
  const supabase = await createClient()
  const authInfo = await getAuthenticatedUserRole(supabase)

  if (!authInfo || !['admin', 'director'].includes(authInfo.rolEfectivo)) {
    return { success: false, error: 'Acción no autorizada.' }
  }

  const { data: usuarioPrevio } = await supabase.from('usuarios').select('*').eq('id', usuarioId).single()

  const payload: any = { estado: 'autorizado' }
  if (rolAsignado) payload.rol = rolAsignado

  const { error } = await supabase
    .from('usuarios')
    .update(payload)
    .eq('id', usuarioId)

  if (error) return { success: false, error: error.message }

  // Auditoría
  await registrarDecisionDirector({
    id_monitoreo: `USR-${usuarioId.slice(0, 8)}`,
    usuario_id: authInfo.user.id,
    usuario_nombre: authInfo.profile?.nombre_completo || 'Director / Administrador',
    usuario_rol: authInfo.rolEfectivo,
    accion: 'APROBACION_USUARIO',
    detalles: {
      modulo: 'USUARIOS',
      tipo_decision: 'AUTORIZACION',
      entidad_codigo: usuarioPrevio?.email || usuarioId,
      entidad_id: usuarioId,
      justificacion: `Usuario autorizado con rol: ${rolAsignado || usuarioPrevio?.rol}`,
      datos_previos: { estado: usuarioPrevio?.estado, rol: usuarioPrevio?.rol },
      datos_nuevos: payload,
      es_simulacion: authInfo.isSimulatingDirector,
      normativa: 'ISO/IEC 17025:2017 Cláusula 6.2 (Personal: autorización y competencia)'
    }
  })

  revalidatePath('/auditoria')
  revalidatePath('/usuarios')
  return { success: true }
}
