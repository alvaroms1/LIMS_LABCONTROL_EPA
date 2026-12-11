'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { registrarDecisionDirector } from '@/utils/auditLogger'
import { cookies } from 'next/headers'
import {
  detectLotCategory,
  generateLotCode,
  getNextAnnualLotSeq,
  mapInventarioTipoToLotCategory,
  validateLotCode,
} from '@/utils/limsCodes'

// ===================== TIPOS =====================

export interface ArticuloInventario {
  id: string
  codigo_interno: string
  nombre: string
  tipo: string
  cantidad_stock: number
  unidad_medida: string
  lote: string | null
  fecha_vencimiento: string | null
  fecha_retesteo: string | null
  proveedor: string | null
  ubicacion: string | null
  stock_minimo: number
  concentracion: string | null
  numero_cas: string | null
  estado: string
  notas: string | null
  registrado_por_id: string | null
  created_at: string
  analista_preparador?: string | null
  ensayo_destinado?: string | null
  foto_url?: string | null
  en_uso?: boolean
  categoria_micro?: string | null
  parametros_calidad?: Record<string, any>
}

export interface Retesteo {
  id: string
  inventario_id: string
  solicitado_por_id: string
  descripcion_proceso: string
  fecha_ensayo: string
  estado: 'pendiente' | 'aprobado' | 'rechazado'
  aprobado_por_id: string | null
  fecha_creacion: string
  fecha_aprobacion: string | null
  articulo?: { nombre: string, lote: string | null } | null
  solicitante?: { nombre_completo: string } | null
  aprobador?: { nombre_completo: string } | null
  ejecutor_nombre?: string
  ejecutor_rol?: string
}

export interface MovimientoKardex {
  id: string
  inventario_id: string
  tipo_movimiento: 'entrada' | 'salida'
  cantidad: number
  fecha: string
  hora: string
  proposito: string | null
  solicitante_id: string | null
  aprobado_por_id: string | null
  notas: string | null
  estado: 'pendiente' | 'aprobada' | 'rechazada'
  created_at: string
  solicitante?: { nombre_completo: string } | null
  aprobador?: { nombre_completo: string } | null
}

export interface HistorialPreparacion {
  id: string
  nombre: string
  tipo: string
  cantidad_stock: number
  unidad_medida: string
  analista_preparador: string | null
  ensayo_destinado: string | null
  fecha_vencimiento: string | null
  created_at: string
}

export interface Receta {
  id: string
  nombre: string
  inventario_id: string
  estado: 'pendiente' | 'aprobada' | 'rechazada'
  notas: string
  created_at: string
  creador: { nombre_completo: string } | null
  aprobador?: { nombre_completo: string } | null
  componentes: RecetaComponente[]
}

export interface RecetaComponente {
  id: string
  receta_id: string
  inventario_id: string
  nombre_componente: string
  cantidad: number
  unidad: string
}

// ===================== INVENTARIO CRUD =====================

export async function getInventario(): Promise<ArticuloInventario[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('inventario')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching inventario:', error)
    return []
  }

  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  return (data || []).map(item => {
    let estado = item.estado
    
    // Evaluate retesteo first
    if (item.fecha_retesteo) {
      const fr = new Date(item.fecha_retesteo + 'T00:00:00')
      fr.setHours(0, 0, 0, 0)
      const diffR = Math.ceil((fr.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24))
      if (diffR < 0) {
        estado = 'inhabilitado'
      }
    }
    
    // If not inhabilitado, evaluate normal vencimiento
    if (estado !== 'inhabilitado' && item.fecha_vencimiento) {
      const fv = new Date(item.fecha_vencimiento + 'T00:00:00')
      fv.setHours(0, 0, 0, 0)
      const diff = Math.ceil((fv.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24))
      if (diff <= 0) estado = 'vencido'
      else if (diff <= 30) estado = 'por_vencer'
    }
    
    if (item.tipo !== 'esterilizacion' && item.cantidad_stock <= 0 && estado !== 'inhabilitado') estado = 'agotado'
    return { ...item, estado }
  })
}

export async function obtenerHistorialPreparaciones() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('inventario')
    .select(`
      id,
      nombre,
      tipo,
      cantidad_stock,
      unidad_medida,
      analista_preparador,
      ensayo_destinado,
      fecha_vencimiento,
      created_at
    `)
    .in('tipo', ['solucion_stock', 'solucion_estandar'])
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching historial de preparaciones:', error)
    return []
  }
  return data
}

export async function obtenerEnsayosCatalogo() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('ensayos_catalogo')
    .select('id, nombre')
    .order('nombre', { ascending: true })

  if (error) {
    console.error('Error fetching ensayos:', error)
    return []
  }
  return data
}

export async function crearArticulo(data: Partial<ArticuloInventario>) {
  const supabase = await createClient()

  const now = new Date()
  const tipo = data.tipo || 'reactivo'
  const lotCategory = mapInventarioTipoToLotCategory(tipo)

  const { data: existentes } = await supabase
    .from('inventario')
    .select('codigo_interno, lote')

  const existingCodes = (existentes || [])
    .flatMap(e => [e.codigo_interno, e.lote])
    .filter((c): c is string => Boolean(c))

  const nextSeq = getNextAnnualLotSeq(existingCodes, lotCategory, now)
  const codigo = generateLotCode(lotCategory, nextSeq, now)

  const rawLote = (data.lote || '').trim()
  const loteOficial = validateLotCode(rawLote) ? rawLote.toUpperCase() : codigo
  let notasFinales = data.notas || null
  if (rawLote && !validateLotCode(rawLote)) {
    const ref = `Lote fabricante: ${rawLote}`
    notasFinales = notasFinales ? `${notasFinales}\n${ref}` : ref
  }

  const esEsterilizacion = tipo === 'esterilizacion'

  const { error } = await supabase.from('inventario').insert({
    codigo_interno: codigo,
    nombre: data.nombre,
    tipo,
    cantidad_stock: esEsterilizacion ? 0 : (data.cantidad_stock || 0),
    unidad_medida: esEsterilizacion ? 'proceso' : (data.unidad_medida || 'g'),
    lote: loteOficial,
    fecha_vencimiento: data.fecha_vencimiento,
    fecha_retesteo: data.fecha_retesteo,
    proveedor: data.proveedor,
    ubicacion: data.ubicacion,
    stock_minimo: esEsterilizacion ? 0 : (data.stock_minimo || 0),
    concentracion: data.concentracion,
    numero_cas: data.numero_cas,
    estado: 'vigente',
    en_uso: data.en_uso ?? true,
    categoria_micro: data.categoria_micro || null,
    notas: notasFinales,
    registrado_por_id: data.registrado_por_id,
    analista_preparador: data.analista_preparador,
    ensayo_destinado: data.ensayo_destinado,
    foto_url: data.foto_url
  })

  if (error) return { success: false, error: error.message }
  revalidatePath('/inventario')
  revalidatePath('/microbiologia')
  revalidatePath('/')
  return { success: true, codigo_interno: codigo }
}

export async function actualizarArticulo(id: string, data: Partial<ArticuloInventario>) {
  const supabase = await createClient()
  const { error } = await supabase.from('inventario').update({
    nombre: data.nombre,
    tipo: data.tipo,
    cantidad_stock: data.cantidad_stock,
    unidad_medida: data.unidad_medida,
    lote: data.lote,
    fecha_vencimiento: data.fecha_vencimiento,
    fecha_retesteo: data.fecha_retesteo,
    proveedor: data.proveedor,
    ubicacion: data.ubicacion,
    stock_minimo: data.stock_minimo,
    concentracion: data.concentracion,
    numero_cas: data.numero_cas,
    notas: data.notas,
    registrado_por_id: data.registrado_por_id,
    analista_preparador: data.analista_preparador,
    ensayo_destinado: data.ensayo_destinado,
    foto_url: data.foto_url
  }).eq('id', id)

  if (error) return { success: false, error: error.message }
  revalidatePath('/inventario')
  revalidatePath('/')
  return { success: true }
}

export async function eliminarArticulo(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('inventario').delete().eq('id', id)
  if (error) return { success: false, error: error.message }
  revalidatePath('/inventario')
  revalidatePath('/')
  return { success: true }
}

// ===================== KARDEX / HISTORIAL CONSUMO =====================

export async function getKardex(inventarioId: string): Promise<MovimientoKardex[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('inventario_kardex')
    .select(`
      *,
      solicitante:solicitante_id(nombre_completo),
      aprobador:aprobado_por_id(nombre_completo)
    `)
    .eq('inventario_id', inventarioId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching kardex:', error)
    return []
  }
  return data as MovimientoKardex[]
}

export async function solicitarSalida(mov: {
  inventario_id: string
  cantidad: number
  proposito: string
  solicitante_id: string
  notas?: string
}) {
  const supabase = await createClient()

  // Comprobar que hay stock suficiente, no es esterilización sin Kardex y no está inhabilitado
  const { data: item } = await supabase
    .from('inventario')
    .select('tipo, codigo_interno, cantidad_stock, fecha_retesteo')
    .eq('id', mov.inventario_id)
    .single()

  if (!item) return { success: false, error: 'Artículo no encontrado' }

  if (item.tipo === 'esterilizacion' || detectLotCategory(item.codigo_interno || '') === 'EST') {
    return {
      success: false,
      error: 'Los lotes de esterilización (LOTE-EST-MMYY-XXX) corresponden a procesos internos y no generan movimientos de descuento en Kardex.'
    }
  }
  
  if (item.fecha_retesteo) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const fr = new Date(item.fecha_retesteo + 'T00:00:00')
    fr.setHours(0, 0, 0, 0)
    const diff = Math.ceil((fr.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
    if (diff < 0) {
      return { success: false, error: 'El artículo está inhabilitado por falta de re-testeo.' }
    }
  }

  if (item.cantidad_stock < mov.cantidad) {
    return { success: false, error: 'Stock insuficiente para solicitar esta cantidad.' }
  }

  const now = new Date()
  const fecha = now.toISOString().split('T')[0]
  const hora = now.toTimeString().split(' ')[0]

  const { error: kardexErr } = await supabase.from('inventario_kardex').insert({
    inventario_id: mov.inventario_id,
    tipo_movimiento: 'salida',
    cantidad: mov.cantidad,
    fecha,
    hora,
    proposito: mov.proposito,
    solicitante_id: mov.solicitante_id,
    notas: mov.notas,
    estado: 'pendiente'
  })

  if (kardexErr) return { success: false, error: kardexErr.message }

  revalidatePath('/inventario')
  return { success: true }
}

export async function aprobarRechazarSalida(kardexId: string, aprobadoPorId: string, aprobar: boolean) {
  const supabase = await createClient()
  
  // Obtener perfil del usuario que aprueba/rechaza
  const { data: profile } = await supabase.from('usuarios').select('nombre_completo, rol').eq('id', aprobadoPorId).single()
  const usuarioRol = profile?.rol || 'operador'
  const usuarioNombre = profile?.nombre_completo || 'Director Técnico'

  // Obtenemos la información de la solicitud y del artículo
  const { data: kardex, error: fetchErr } = await supabase
    .from('inventario_kardex')
    .select('*, inventario(nombre, codigo_interno, lote)')
    .eq('id', kardexId)
    .single()

  if (fetchErr || !kardex) return { success: false, error: 'No se encontró la solicitud de salida.' }

  if (!aprobar) {
    // Si se rechaza, solo actualizamos el estado
    const { error } = await supabase.from('inventario_kardex').update({
      estado: 'rechazada',
      aprobado_por_id: aprobadoPorId
    }).eq('id', kardexId)
    
    if (error) return { success: false, error: error.message }
  } else {
    // Obtenemos el stock actual
    const { data: item } = await supabase.from('inventario').select('cantidad_stock').eq('id', kardex.inventario_id).single()
    if (!item) return { success: false, error: 'Artículo no encontrado.' }
    
    const nuevoStock = item.cantidad_stock - kardex.cantidad
    if (nuevoStock < 0) return { success: false, error: 'El stock actual es menor que la cantidad solicitada.' }
    
    // Actualizamos el stock
    const { error: stockErr } = await supabase.from('inventario').update({ cantidad_stock: nuevoStock }).eq('id', kardex.inventario_id)
    if (stockErr) return { success: false, error: stockErr.message }
    
    // Actualizamos la solicitud a aprobada
    const { error: updateErr } = await supabase.from('inventario_kardex').update({
      estado: 'aprobada',
      aprobado_por_id: aprobadoPorId
    }).eq('id', kardexId)
    if (updateErr) return { success: false, error: updateErr.message }
  }

  // Registrar auditoría de Director para trazabilidad de inventario ISO 17025
  try {
    const itemNombre = (kardex as any).inventario?.nombre || 'Insumo'
    const itemCodigo = (kardex as any).inventario?.codigo_interno || kardex.inventario_id
    await registrarDecisionDirector({
      id_monitoreo: `KDX-${kardexId.slice(0, 8)}`,
      usuario_id: aprobadoPorId,
      usuario_nombre: usuarioNombre,
      usuario_rol: usuarioRol,
      accion: aprobar ? 'APROBACION_SALIDA_KARDEX' : 'RECHAZO_SALIDA_KARDEX',
      detalles: {
        modulo: 'INVENTARIO',
        tipo_decision: aprobar ? 'APROBACION' : 'RECHAZO',
        entidad_codigo: `${itemNombre} (${itemCodigo})`,
        entidad_id: kardexId,
        justificacion: aprobar 
          ? `Autorizada salida de ${kardex.cantidad} unidades para: ${kardex.proposito || 'Análisis de laboratorio'}`
          : `Rechazada solicitud de salida de ${kardex.cantidad} unidades`,
        cantidad: kardex.cantidad,
        proposito: kardex.proposito,
        es_simulacion: false,
        normativa: 'ISO/IEC 17025:2017 Cláusula 6.4 / 7.11 (Control y trazabilidad de reactivos e insumos)'
      }
    })
  } catch (err) {
    console.error('Error registrando auditoría en kardex salida:', err)
  }
  
  revalidatePath('/inventario')
  revalidatePath('/auditoria')
  return { success: true }
}

// ===================== RECETAS =====================

export async function getRecetas(inventarioId?: string): Promise<Receta[]> {
  const supabase = await createClient()
  let query = supabase
    .from('inventario_recetas')
    .select(`
      *,
      creador:creado_por_id(nombre_completo),
      aprobador:aprobado_por_id(nombre_completo),
      componentes:inventario_receta_componentes(*)
    `)
    .order('created_at', { ascending: false })

  if (inventarioId) {
    query = query.eq('inventario_id', inventarioId)
  }

  const { data, error } = await query
  if (error) {
    console.error('Error fetching recetas:', error)
    return []
  }
  return data as Receta[]
}

export async function crearReceta(receta: {
  nombre: string
  inventario_id: string | null
  creado_por_id: string
  notas?: string
  componentes: { inventario_id: string | null; nombre_componente: string; cantidad: number; unidad: string }[]
}) {
  const supabase = await createClient()

  const { data: newReceta, error: recErr } = await supabase
    .from('inventario_recetas')
    .insert({
      nombre: receta.nombre,
      inventario_id: receta.inventario_id,
      estado: 'pendiente',
      creado_por_id: receta.creado_por_id,
      notas: receta.notas
    })
    .select()
    .single()

  if (recErr || !newReceta) return { success: false, error: recErr?.message || 'Error al crear receta' }

  if (receta.componentes.length > 0) {
    const comps = receta.componentes.map(c => ({
      receta_id: newReceta.id,
      inventario_id: c.inventario_id,
      nombre_componente: c.nombre_componente,
      cantidad: c.cantidad,
      unidad: c.unidad
    }))

    const { error: compErr } = await supabase
      .from('inventario_receta_componentes')
      .insert(comps)

    if (compErr) return { success: false, error: compErr.message }
  }

  revalidatePath('/inventario')
  return { success: true }
}

export async function aprobarReceta(recetaId: string, aprobadoPorId: string, aprobar: boolean) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('inventario_recetas')
    .update({
      estado: aprobar ? 'aprobada' : 'rechazada',
      aprobado_por_id: aprobadoPorId,
      fecha_aprobacion: new Date().toISOString().split('T')[0]
    })
    .eq('id', recetaId)

  if (error) return { success: false, error: error.message }
  revalidatePath('/inventario')
  return { success: true }
}

// ===================== USUARIOS HELPER =====================

export async function getUsuariosParaKardex() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('usuarios')
    .select('id, nombre_completo, rol')
    .order('nombre_completo')
  return data || []
}

export async function actualizarReceta(recetaId: string, receta: {
  nombre: string
  creado_por_id: string // We use this as "actualizado_por_id" for tracking
  notas?: string
  componentes: { inventario_id: string | null; nombre_componente: string; cantidad: number; unidad: string }[]
}) {
  const supabase = await createClient()

  // Update receta headers
  const { error: recErr } = await supabase
    .from('inventario_recetas')
    .update({
      nombre: receta.nombre,
      creado_por_id: receta.creado_por_id,
      fecha_actualizacion: new Date().toISOString(),
      notas: receta.notas,
      estado: 'pendiente' // Reset to pending upon edit
    })
    .eq('id', recetaId)

  if (recErr) return { success: false, error: recErr.message }

  // Delete existing components
  await supabase.from('inventario_receta_componentes').delete().eq('receta_id', recetaId)

  // Insert new components
  if (receta.componentes.length > 0) {
    const comps = receta.componentes.map(c => ({
      receta_id: recetaId,
      inventario_id: c.inventario_id,
      nombre_componente: c.nombre_componente,
      cantidad: c.cantidad,
      unidad: c.unidad
    }))

    const { error: compErr } = await supabase
      .from('inventario_receta_componentes')
      .insert(comps)

    if (compErr) return { success: false, error: compErr.message }
  }

  revalidatePath('/inventario')
  return { success: true }
}

// ===================== RETESTEOS =====================



export async function obtenerRetesteos() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('inventario_retesteos')
    .select(`
      *,
      articulo:inventario_id(nombre, lote),
      solicitante:solicitado_por_id(nombre_completo),
      aprobador:aprobado_por_id(nombre_completo)
    `)
    .order('fecha_creacion', { ascending: false })

  if (error) {
    console.error('Error fetching retesteos:', error)
    return []
  }
  return data as Retesteo[]
}

export async function solicitarRetesteo(params: {
  inventario_id: string
  solicitado_por_id: string
  descripcion_proceso: string
  fecha_ensayo: string
  ejecutor_nombre: string
  ejecutor_rol: string
}) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('inventario_retesteos')
    .insert({
      inventario_id: params.inventario_id,
      solicitado_por_id: params.solicitado_por_id,
      descripcion_proceso: params.descripcion_proceso,
      fecha_ensayo: params.fecha_ensayo,
      ejecutor_nombre: params.ejecutor_nombre,
      ejecutor_rol: params.ejecutor_rol
    })

  if (error) return { success: false, error: error.message }
  revalidatePath('/inventario')
  return { success: true }
}

export async function aprobarRechazarRetesteo(
  retesteoId: string,
  estado: 'aprobado' | 'rechazado',
  aprobadoPorId: string,
  inventarioId: string
) {
  const supabase = await createClient()

  const { data: profile } = await supabase.from('usuarios').select('nombre_completo, rol').eq('id', aprobadoPorId).single()
  const usuarioRol = profile?.rol || 'operador'
  const usuarioNombre = profile?.nombre_completo || 'Director Técnico'

  const { data: invItem } = await supabase.from('inventario').select('nombre, codigo_interno, lote').eq('id', inventarioId).single()

  const { error } = await supabase
    .from('inventario_retesteos')
    .update({
      estado,
      aprobado_por_id: aprobadoPorId,
      fecha_aprobacion: new Date().toISOString()
    })
    .eq('id', retesteoId)

  if (error) return { success: false, error: error.message }

  if (estado === 'aprobado') {
    // Cuando se aprueba el retesteo, la fecha_retesteo del artículo se debe borrar (null)
    const { error: invErr } = await supabase
      .from('inventario')
      .update({ fecha_retesteo: null })
      .eq('id', inventarioId)
    if (invErr) return { success: false, error: invErr.message }
  }

  // Registrar auditoría de Director
  try {
    const itemNombre = invItem?.nombre || 'Insumo'
    const itemCodigo = invItem?.codigo_interno || inventarioId
    await registrarDecisionDirector({
      id_monitoreo: `RET-${retesteoId.slice(0, 8)}`,
      usuario_id: aprobadoPorId,
      usuario_nombre: usuarioNombre,
      usuario_rol: usuarioRol,
      accion: estado === 'aprobado' ? 'APROBACION_RETESTEO' : 'RECHAZO_RETESTEO',
      detalles: {
        modulo: 'RETESTEOS',
        tipo_decision: estado === 'aprobado' ? 'APROBACION' : 'RECHAZO',
        entidad_codigo: `${itemNombre} (${itemCodigo})`,
        entidad_id: retesteoId,
        justificacion: estado === 'aprobado'
          ? `Aprobada extensión de vigencia por retesteo analítico conforme a especificaciones`
          : `Rechazado ensayo de retesteo`,
        es_simulacion: false,
        normativa: 'ISO/IEC 17025:2017 Cláusula 6.4 (Equipos y reactivos: control de reactivos críticos)'
      }
    })
  } catch (err) {
    console.error('Error registrando auditoría en retesteo:', err)
  }

  revalidatePath('/inventario')
  revalidatePath('/auditoria')
  return { success: true }
}

// ===================== AUTORIZACIÓN DE SALIDAS =====================

export async function obtenerSalidasPendientes() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('inventario_kardex')
    .select(`
      id,
      tipo_movimiento,
      cantidad,
      fecha,
      hora,
      proposito,
      estado,
      created_at,
      inventario:inventario_id (
        id,
        nombre,
        tipo,
        unidad_medida,
        codigo_interno
      ),
      solicitante:solicitante_id (
        id,
        nombre_completo
      )
    `)
    .eq('estado', 'pendiente')
    .eq('tipo_movimiento', 'salida')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching salidas pendientes:', error)
    return []
  }
  return data
}

export async function getHistorialSalidas() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('inventario_kardex')
    .select(`
      id,
      tipo_movimiento,
      cantidad,
      fecha,
      hora,
      proposito,
      estado,
      created_at,
      inventario:inventario_id (
        id,
        nombre,
        tipo,
        unidad_medida,
        codigo_interno
      ),
      solicitante:solicitante_id (
        id,
        nombre_completo
      ),
      aprobador:aprobado_por_id (
        id,
        nombre_completo
      )
    `)
    .in('estado', ['aprobada', 'rechazada'])
    .eq('tipo_movimiento', 'salida')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching historial salidas:', error)
    return []
  }
  return data
}

export async function uploadInventarioFoto(formData: FormData): Promise<{ success: boolean; url?: string; error?: string }> {
  const file = formData.get('file') as File
  if (!file) return { success: false, error: 'No file provided' }

  const supabase = await createClient()

  const fileExt = file.name.split('.').pop()
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
  const filePath = `${fileName}`

  const { error: uploadError } = await supabase.storage
    .from('inventario_fotos')
    .upload(filePath, file)

  if (uploadError) {
    console.error('Error uploading photo:', uploadError)
    return { success: false, error: uploadError.message }
  }

  const { data } = supabase.storage
    .from('inventario_fotos')
    .getPublicUrl(filePath)

  return { success: true, url: data.publicUrl }
}
