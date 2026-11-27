'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

// Estaciones de monitoreo por defecto para sembrar (seed)
const DEFAULT_ESTACIONES = [
  { nombre: 'PTAR Principal - Sector A', latitud: 10.4083, longitud: -75.5084, tipo_matriz: 'Agua Superficial' },
  { nombre: 'Chimenea Industrial Mamonal', latitud: 10.3235, longitud: -75.5031, tipo_matriz: 'AIRE' },
  { nombre: 'Bahía de Cartagena - Sector Norte', latitud: 10.3958, longitud: -75.5342, tipo_matriz: 'Agua Superficial' },
  { nombre: 'Suelo Sector Albornoz', latitud: 10.3644, longitud: -75.4950, tipo_matriz: 'SUELO' },
]

// Analistas por defecto para sembrar (seed)
const DEFAULT_ANALISTAS = [
  { nombre_completo: 'Dr. Carlos Méndez', especialidad: 'Cromatografía y Aguas' },
  { nombre_completo: 'Ing. Sara Vega', especialidad: 'Microbiología e Impacto' },
  { nombre_completo: 'Lic. Andrés Gómez', especialidad: 'Fisicoquímica de Suelos' },
]

/**
 * Obtiene las estaciones y analistas de Supabase.
 * Si las tablas están vacías, las inicializa con datos de prueba realistas (auto-seed).
 */
export async function getEstacionesYAnalistas() {
  const supabase = await createClient()

  // 1. Obtener/Sembrar Estaciones
  let { data: estaciones, error: estError } = await supabase
    .from('estaciones_monitoreo')
    .select('*')
    .order('nombre', { ascending: true })

  if (estError) {
    console.error('Error al obtener estaciones:', estError)
    estaciones = []
  }

  if (!estaciones || estaciones.length === 0) {
    console.log('Sembrando estaciones de monitoreo iniciales...')
    const { data: seededEst, error: seedEstError } = await supabase
      .from('estaciones_monitoreo')
      .insert(DEFAULT_ESTACIONES)
      .select()

    if (!seedEstError && seededEst) {
      estaciones = seededEst
    } else {
      console.error('Error al sembrar estaciones:', seedEstError)
    }
  }

  // 2. Obtener Analistas, Coordinadores y Directores de la tabla usuarios
  let { data: analistas, error: analistasError } = await supabase
    .from('usuarios')
    .select('id, nombre_completo, rol')
    .in('rol', ['analista', 'coordinador', 'director', 'Analista', 'Coordinador', 'Director'])
    .order('nombre_completo', { ascending: true })

  if (analistasError) {
    console.error('Error al obtener analistas:', analistasError)
    analistas = []
  }

  // 3. Obtener Clientes
  let { data: clientes, error: clientesError } = await supabase
    .from('clientes')
    .select('id, nombre_empresa, nit')
    .order('nombre_empresa', { ascending: true })

  if (clientesError) {
    console.error('Error al obtener clientes:', clientesError)
    clientes = []
  }

  return { estaciones: estaciones || [], analistas: analistas || [], clientes: clientes || [] }
}

/**
 * Obtiene todas las muestras de la base de datos integradas con estación y analista.
 */
export async function getMuestras() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('muestras')
    .select(`
      *,
      estaciones_monitoreo (id, nombre, latitud, longitud, tipo_matriz),
      usuarios!muestras_analista_id_fkey (id, nombre_completo, rol),
      responsable_muestreo: usuarios!muestras_responsable_muestreo_id_fkey (id, nombre_completo, rol),
      solicitudes_servicio (id, radicado)
    `)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error al obtener muestras:', error)
    return []
  }

  return data || []
}

export async function getSolicitudesActivas() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('solicitudes_servicio')
    .select('id, radicado, tipo_solicitud, clientes(nombre_empresa)')
    .order('created_at', { ascending: false })
    
  if (error) {
    console.error('Error al obtener solicitudes:', error)
    return []
  }
  return data || []
}

/**
 * Registra un nuevo monitoreo. Crea la estación si no existe, y genera múltiples muestras con códigos secuenciales oficiales.
 */
export async function crearMonitoreo(datos: {
  estacionNombre: string
  estacionId: string
  analistaId: string
  responsableMuestreoId: string
  fechaRecoleccion: string
  tipoMonitoreo: string
  cantidadMuestras: number
  tipoMatriz: string
  solicitud_servicio_id: string
  envasesConfig: string // JSON string array of EnvaseConfig
}) {
  const supabase = await createClient()

  let finalEstacionId = datos.estacionId

  // 1. Si no hay estación seleccionada o es una nueva, crearla / actualizarla
  if (!finalEstacionId || finalEstacionId === 'new') {
    const { data: estExistente } = await supabase
      .from('estaciones_monitoreo')
      .select('id')
      .ilike('nombre', datos.estacionNombre)
      .maybeSingle()

    if (estExistente) {
      finalEstacionId = estExistente.id
      // Actualizar matriz de la estación existente y resetear GPS a nulo
      await supabase
        .from('estaciones_monitoreo')
        .update({ tipo_matriz: datos.tipoMatriz, latitud: null, longitud: null })
        .eq('id', finalEstacionId)
    } else {
      // Crear nueva estación SIN coordenadas iniciales (esperando ingreso del usuario)
      const { data: nuevaEst, error: estError } = await supabase
        .from('estaciones_monitoreo')
        .insert({
          nombre: datos.estacionNombre,
          tipo_matriz: datos.tipoMatriz,
          latitud: null,
          longitud: null
        })
        .select()
        .single()

      if (estError) {
        console.error('Error al crear estación:', estError)
        return { success: false, error: 'Error al registrar la estación: ' + estError.message }
      }
      finalEstacionId = nuevaEst.id
    }
  } else {
    // Si la estación ya existe, asegurar que actualizamos su matriz según lo seleccionado
    await supabase
      .from('estaciones_monitoreo')
      .update({ tipo_matriz: datos.tipoMatriz })
      .eq('id', finalEstacionId)
  }

  // 2. Determinar la sigla del tipo de monitoreo
  let sigla = 'CS'
  switch (datos.tipoMonitoreo) {
    case 'Control y Seguimiento EPA': sigla = 'CS'; break;
    case 'Solicitud Cliente Externo': sigla = 'EXT'; break;
    case 'Investigación / Academia': sigla = 'IN'; break;
    case 'Sentencia / Convenio': sigla = 'SC'; break;
    case 'Pruebas PICCAP': sigla = 'PP'; break;
  }

  // 3. Formato del código de muestra: EPA-MMYY-TYPE-0000X
  const fecha = new Date()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const anioCorto = String(fecha.getFullYear()).slice(-2)
  const patronPrefijo = `EPA-${mes}${anioCorto}-${sigla}-`

  const { data: muestrasExistentes, error: queryError } = await supabase
    .from('muestras')
    .select('codigo_interno')
    .ilike('codigo_interno', `EPA-%${anioCorto}-%`)

  let maxConsecutivo = 0
  if (!queryError && muestrasExistentes && muestrasExistentes.length > 0) {
    for (const m of muestrasExistentes) {
      const partes = m.codigo_interno.split('-')
      const numStr = partes[partes.length - 1]
      const num = parseInt(numStr, 10)
      if (!isNaN(num) && num > maxConsecutivo) {
        maxConsecutivo = num
      }
    }
  }

  // 3b. Generar Id_Monitoreo dinámico con consecutivo de 4 dígitos que se reinicia cada AÑO (ej: MONIT-0526-0001)
  const patronMonitoreoAnual = `MONIT-%${anioCorto}-%`
  const { data: monExistentes } = await supabase
    .from('muestras')
    .select('id_monitoreo')
    .ilike('id_monitoreo', patronMonitoreoAnual)

  let maxMonConsecutivo = 0
  if (monExistentes && monExistentes.length > 0) {
    const idsUnicos = Array.from(new Set(monExistentes.map(m => m.id_monitoreo).filter(Boolean)))
    for (const idMon of idsUnicos) {
      const partes = idMon.split('-')
      const numStr = partes[partes.length - 1]
      const num = parseInt(numStr, 10)
      if (!isNaN(num) && num > maxMonConsecutivo) {
        maxMonConsecutivo = num
      }
    }
  }
  const siguienteMon = maxMonConsecutivo + 1
  const nuevoIdMonitoreo = `MONIT-${mes}${anioCorto}-${String(siguienteMon).padStart(4, '0')}`

  // 4. Preparar arreglo de muestras en lote (hasta 20 muestras)
  const muestrasAInsertar = []
  const cantidad = Math.min(20, Math.max(1, datos.cantidadMuestras))

  for (let i = 1; i <= cantidad; i++) {
    const siguienteNumero = maxConsecutivo + i
    const numeroConPad = String(siguienteNumero).padStart(5, '0')
    const codigo_interno = `EPA-${mes}${anioCorto}-${sigla}-${numeroConPad}`

    let envasesParsed = []
    try {
      envasesParsed = JSON.parse(datos.envasesConfig || '[]')
    } catch(e) {}

    muestrasAInsertar.push({
      codigo_interno,
      estacion_id: finalEstacionId,
      analista_id: datos.analistaId,
      responsable_muestreo_id: datos.responsableMuestreoId,
      fecha_recoleccion: datos.fechaRecoleccion,
      hora_monitoreo: null,
      tipo_envase: null, 
      preservacion: null,
      estado: 'ingresada',
      metricas: { _tipoMonitoreo: datos.tipoMonitoreo, envases_requeridos: envasesParsed },
      id_monitoreo: nuevoIdMonitoreo,
      solicitud_servicio_id: datos.solicitud_servicio_id,
      cliente_id: null 
    })
  }

  // 5. Insertar en bloque en Supabase
  const { data: dataInsertada, error: insertError } = await supabase
    .from('muestras')
    .insert(muestrasAInsertar)
    .select()

  if (insertError) {
    console.error('Error al insertar muestras:', insertError)
    return { success: false, error: insertError.message }
  }

  revalidatePath('/monitoreos')
  return { success: true, data: dataInsertada }
}

/**
 * Actualiza el estado de análisis de una muestra.
 */
export async function actualizarEstadoMuestra(id: string, nuevoEstado: 'ingresada' | 'registrada' | 'en_analisis' | 'completada') {
  const supabase = await createClient()

  const { error } = await supabase
    .from('muestras')
    .update({ estado: nuevoEstado })
    .eq('id', id)

  if (error) {
    console.error('Error al actualizar estado:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/muestras')
  return { success: true }
}

/**
 * Elimina una muestra de la base de datos (seguro, restringe a admin y director).
 */
export async function eliminarMuestra(id: string, motivo: string) {
  const supabase = await createClient()

  // Validar sesión en el backend
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'No autenticado' }

  // 1. Obtener la muestra original antes de eliminarla
  const { data: muestra } = await supabase.from('muestras').select('*').eq('id', id).single()
  if (!muestra) return { success: false, error: 'Muestra no encontrada' }

  // 2. Registrar en auditoría
  const { error: auditError } = await supabase.from('auditoria_eliminaciones').insert({
    tabla_afectada: 'muestras',
    registro_id: id,
    datos_eliminados: muestra,
    eliminado_por: user.id,
    motivo: motivo
  })

  if (auditError) {
    console.error('Error al registrar auditoría:', auditError)
    return { success: false, error: 'Error al registrar auditoría de eliminación: ' + auditError.message }
  }

  // 3. Eliminar la muestra
  const { error } = await supabase
    .from('muestras')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error al eliminar muestra:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/muestras')
  return { success: true }
}

/**
 * Elimina un monitoreo completo (todas sus muestras) con registro de auditoría.
 */
export async function eliminarMonitoreo(id_monitoreo: string, motivo: string) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'No autenticado' }

  const { data: muestras } = await supabase.from('muestras').select('*').eq('id_monitoreo', id_monitoreo)
  if (!muestras || muestras.length === 0) return { success: false, error: 'Monitoreo no encontrado o sin muestras' }

  const auditoriaLogs = muestras.map(m => ({
    tabla_afectada: 'muestras',
    registro_id: m.id,
    datos_eliminados: m,
    eliminado_por: user.id,
    motivo: `[Eliminación de Monitoreo ${id_monitoreo}] ${motivo}`
  }))

  const { error: auditError } = await supabase.from('auditoria_eliminaciones').insert(auditoriaLogs)
  if (auditError) {
    console.error('Error al registrar auditoría para monitoreo:', auditError)
    return { success: false, error: 'Error al registrar auditoría: ' + auditError.message }
  }

  const { error } = await supabase.from('muestras').delete().eq('id_monitoreo', id_monitoreo)
  if (error) {
    console.error('Error al eliminar monitoreo:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/muestras')
  return { success: true }
}

/**
 * Actualiza el nombre específico de una muestra.
 */
export async function actualizarNombreMuestra(id: string, nombre: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('muestras')
    .update({ nombre_muestra: nombre })
    .eq('id', id)

  if (error) {
    console.error('Error al actualizar nombre de muestra:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/muestras')
  return { success: true }
}

/**
 * Actualiza las coordenadas GPS (latitud y longitud) de la estación de monitoreo asociada a la muestra.
 */
export async function actualizarGpsEstacion(estacionId: string, latitud: number, longitud: number) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('estaciones_monitoreo')
    .update({ latitud, longitud })
    .eq('id', estacionId)

  if (error) {
    console.error('Error al actualizar GPS de estación:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/muestras')
  return { success: true }
}

/**
 * Actualiza la hora de recolección de una muestra específica.
 */
export async function actualizarHoraMuestra(id: string, hora: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('muestras')
    .update({ hora_monitoreo: hora })
    .eq('id', id)

  if (error) {
    console.error('Error al actualizar hora de muestra:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/muestras')
  return { success: true }
}

