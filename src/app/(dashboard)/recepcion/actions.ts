'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export interface DatosRecepcion {
  temperatura: number
  condicionEnvase: 'conforme' | 'con_observaciones' | 'no_conforme'
  cadenaCustodiaConforme: boolean
  cumplePreservacion: boolean
  planMuestreo: string
  observaciones: string
  veredicto: 'aceptada' | 'aceptada_con_desviacion' | 'rechazada'
  horaRecepcion?: string
}

/**
 * Obtiene todas las muestras con datos completos de estación, analista,
 * responsable de muestreo y solicitud/cliente para el módulo de recepción.
 */
export async function getMuestrasRecepcion() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('muestras')
    .select(`
      *,
      estaciones_monitoreo (id, nombre, latitud, longitud, tipo_matriz, codigo_estacion),
      usuarios!muestras_analista_id_fkey (id, nombre_completo, rol),
      responsable_muestreo: usuarios!muestras_responsable_muestreo_id_fkey (id, nombre_completo, rol),
      solicitudes_servicio (id, radicado, tipo_solicitud, detalles, clientes (id, nombre_empresa, nit))
    `)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error al obtener muestras para recepción:', error)
    return []
  }

  return data || []
}

/**
 * Registra la recepción individual de una muestra en el laboratorio.
 * Valida temperatura, integridad de envases, cadena de custodia y plan de muestreo.
 */
export async function registrarRecepcionMuestra(
  muestraId: string,
  datos: DatosRecepcion
) {
  const supabase = await createClient()

  // 1. Obtener usuario que realiza la recepción
  const { data: { user } } = await supabase.auth.getUser()
  let usuarioNombre = 'Personal de Laboratorio'
  let usuarioId = null

  if (user) {
    usuarioId = user.id
    const { data: perfil } = await supabase
      .from('usuarios')
      .select('nombre_completo, rol')
      .eq('id', user.id)
      .maybeSingle()

    if (perfil?.nombre_completo) {
      usuarioNombre = `${perfil.nombre_completo} (${(perfil.rol || 'Receptor').toUpperCase()})`
    }
  }

  // 2. Obtener muestra actual
  const { data: muestraActual, error: errorFetch } = await supabase
    .from('muestras')
    .select('id, codigo_interno, metricas, estado')
    .eq('id', muestraId)
    .single()

  if (errorFetch || !muestraActual) {
    return { success: false, error: 'Muestra no encontrada en la base de datos' }
  }

  // 3. Estructurar métricas de recepción
  const metricas = muestraActual.metricas || {}
  const ahora = new Date()
  const horaDefault = ahora.toTimeString().slice(0, 5)

  metricas.recepcion = {
    temperatura: Number(datos.temperatura),
    condicionEnvase: datos.condicionEnvase,
    cadenaCustodiaConforme: Boolean(datos.cadenaCustodiaConforme),
    cumplePreservacion: Boolean(datos.cumplePreservacion),
    planMuestreo: datos.planMuestreo || 'Protocolo Estándar EPA',
    observaciones: datos.observaciones || '',
    veredicto: datos.veredicto,
    fechaRecepcion: ahora.toISOString(),
    horaRecepcion: datos.horaRecepcion || horaDefault,
    recibidoPor: usuarioNombre,
    recibidoPorId: usuarioId
  }

  // 4. Determinar nuevo estado
  let nuevoEstado = muestraActual.estado
  if (datos.veredicto === 'rechazada') {
    nuevoEstado = 'rechazada'
  } else {
    // Si estaba ingresada o rechazada, pasa a registrada (lista para ensayos)
    if (muestraActual.estado === 'ingresada' || muestraActual.estado === 'rechazada') {
      nuevoEstado = 'registrada'
    }
  }

  const { error: updateError } = await supabase
    .from('muestras')
    .update({
      metricas,
      estado: nuevoEstado
    })
    .eq('id', muestraId)

  if (updateError) {
    console.error('Error al registrar recepción:', updateError)
    return { success: false, error: updateError.message }
  }

  revalidatePath('/recepcion')
  revalidatePath('/ensayos')
  revalidatePath('/monitoreos')
  revalidatePath('/')
  return { success: true }
}

/**
 * Registra la recepción masiva (en lote) para un conjunto de muestras pertenecientes
 * a un mismo monitoreo o campaña de campo.
 */
export async function registrarRecepcionLote(
  muestraIds: string[],
  datos: DatosRecepcion
) {
  const supabase = await createClient()

  if (!muestraIds || muestraIds.length === 0) {
    return { success: false, error: 'No se seleccionaron muestras para recepción en lote' }
  }

  // 1. Obtener usuario receptor
  const { data: { user } } = await supabase.auth.getUser()
  let usuarioNombre = 'Personal de Laboratorio'
  let usuarioId = null

  if (user) {
    usuarioId = user.id
    const { data: perfil } = await supabase
      .from('usuarios')
      .select('nombre_completo, rol')
      .eq('id', user.id)
      .maybeSingle()

    if (perfil?.nombre_completo) {
      usuarioNombre = `${perfil.nombre_completo} (${(perfil.rol || 'Receptor').toUpperCase()})`
    }
  }

  // 2. Traer todas las muestras indicadas
  const { data: muestrasList, error: errorFetch } = await supabase
    .from('muestras')
    .select('id, codigo_interno, metricas, estado')
    .in('id', muestraIds)

  if (errorFetch || !muestrasList) {
    return { success: false, error: 'Error al consultar muestras del lote' }
  }

  const ahora = new Date()
  const horaDefault = ahora.toTimeString().slice(0, 5)

  // 3. Actualizar una por una conservando sus métricas particulares
  for (const m of muestrasList) {
    const metricas = m.metricas || {}
    metricas.recepcion = {
      temperatura: Number(datos.temperatura),
      condicionEnvase: datos.condicionEnvase,
      cadenaCustodiaConforme: Boolean(datos.cadenaCustodiaConforme),
      cumplePreservacion: Boolean(datos.cumplePreservacion),
      planMuestreo: datos.planMuestreo || 'Protocolo Estándar EPA',
      observaciones: datos.observaciones || '',
      veredicto: datos.veredicto,
      fechaRecepcion: ahora.toISOString(),
      horaRecepcion: datos.horaRecepcion || horaDefault,
      recibidoPor: usuarioNombre,
      recibidoPorId: usuarioId,
      recepcionEnLote: true
    }

    let nuevoEstado = m.estado
    if (datos.veredicto === 'rechazada') {
      nuevoEstado = 'rechazada'
    } else if (m.estado === 'ingresada' || m.estado === 'rechazada') {
      nuevoEstado = 'registrada'
    }

    const { error: errUp } = await supabase
      .from('muestras')
      .update({
        metricas,
        estado: nuevoEstado
      })
      .eq('id', m.id)

    if (errUp) {
      console.error(`Error al actualizar muestra ${m.codigo_interno}:`, errUp)
    }
  }

  revalidatePath('/recepcion')
  revalidatePath('/ensayos')
  revalidatePath('/monitoreos')
  revalidatePath('/')
  return { success: true, count: muestrasList.length }
}

/**
 * Revierte la recepción de una muestra (vuelve de 'registrada' o 'rechazada' a 'ingresada').
 * Solo permitido si la muestra aún no ha comenzado análisis o sido completada.
 */
export async function revertirRecepcion(muestraId: string) {
  const supabase = await createClient()

  const { data: muestra, error: errFetch } = await supabase
    .from('muestras')
    .select('id, codigo_interno, estado, metricas')
    .eq('id', muestraId)
    .single()

  if (errFetch || !muestra) {
    return { success: false, error: 'Muestra no encontrada' }
  }

  if (muestra.estado === 'en_analisis' || muestra.estado === 'completada') {
    return {
      success: false,
      error: `No se puede revertir la recepción porque la muestra ya se encuentra en estado '${muestra.estado}'.`
    }
  }

  const metricas = muestra.metricas || {}
  delete metricas.recepcion

  const { error: errUpdate } = await supabase
    .from('muestras')
    .update({
      estado: 'ingresada',
      metricas
    })
    .eq('id', muestraId)

  if (errUpdate) {
    return { success: false, error: errUpdate.message }
  }

  revalidatePath('/recepcion')
  revalidatePath('/ensayos')
  revalidatePath('/monitoreos')
  revalidatePath('/')
  return { success: true }
}
