'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import {
  generateAnalysisCode,
  getNextDailyAnalysisSeq,
  validateAnalysisCode,
} from '@/utils/limsCodes'

async function ensureFisAnalysisCode(
  supabase: Awaited<ReturnType<typeof createClient>>,
  metricas: Record<string, any>
): Promise<string> {
  const existingCode = metricas?._codigo_analisis_fis
  if (typeof existingCode === 'string' && validateAnalysisCode(existingCode, 'FIS')) {
    return existingCode.trim().toUpperCase()
  }

  const { data: rows } = await supabase
    .from('muestras')
    .select('metricas')

  const existingCodes = (rows || [])
    .map((r: any) => r?.metricas?._codigo_analisis_fis)
    .filter((c: unknown): c is string => typeof c === 'string' && c.length > 0)

  const now = new Date()
  const seq = getNextDailyAnalysisSeq(existingCodes, now, 'FIS')
  return generateAnalysisCode(now, seq, 'FIS')
}

/**
 * Obtiene las estaciones, el catálogo de ensayos físico-químicos dinámicos
 * y todas las muestras de la base de datos.
 */
export async function getEstacionesConMuestras() {
  const supabase = await createClient()

  // 1. Obtener todas las estaciones de monitoreo
  const { data: estaciones, error: estError } = await supabase
    .from('estaciones_monitoreo')
    .select('*')
    .order('nombre', { ascending: true })

  if (estError) {
    console.error('Error al obtener estaciones en ensayos:', estError)
  }

  // 2. Obtener el catálogo dinámico de ensayos
  const { data: catalogoEnsayos, error: catError } = await supabase
    .from('ensayos_catalogo')
    .select('*')
    .order('nombre', { ascending: true })

  if (catError) {
    console.error('Error al obtener catálogo de ensayos:', catError)
  }

  // 3. Obtener todas las muestras integradas con su estación de monitoreo
  const { data: muestras, error: mueError } = await supabase
    .from('muestras')
    .select(`
      *,
      estaciones_monitoreo (id, nombre, tipo_matriz, codigo_estacion)
    `)
    .order('created_at', { ascending: false })

  if (mueError) {
    console.error('Error al obtener muestras en ensayos:', mueError)
  }

  return {
    estaciones: estaciones || [],
    catalogoEnsayos: catalogoEnsayos || [],
    muestras: muestras || []
  }
}

/**
 * Guarda la asignación de ensayos (parámetros físico-químicos) para una muestra
 * y actualiza su estado en la base de datos.
 */
export async function guardarAsignacionEnsayos(
  muestraId: string,
  metricasActualizadas: Record<string, any>,
  nuevoEstado: 'ingresada' | 'registrada' | 'en_analisis' | 'completada' | 'rechazada'
) {
  const supabase = await createClient()
  const codigoAnalisisFis = await ensureFisAnalysisCode(supabase, metricasActualizadas)

  const metricasConCodigo = {
    ...metricasActualizadas,
    _codigo_analisis_fis: codigoAnalisisFis,
  }

  const { error } = await supabase
    .from('muestras')
    .update({
      metricas: metricasConCodigo,
      estado: nuevoEstado
    })
    .eq('id', muestraId)

  if (error) {
    console.error('Error al guardar asignación de ensayos:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/ensayos')
  revalidatePath('/muestras')
  revalidatePath('/revision')
  revalidatePath('/reportes')
  revalidatePath('/')
  return { success: true, codigoAnalisisFis }
}

/**
 * Guarda los resultados analíticos ingresados para los ensayos de una muestra
 * y actualiza su estado.
 */
export async function guardarResultadosEnsayos(
  muestraId: string,
  metricasActualizadas: Record<string, any>,
  nuevoEstado: 'ingresada' | 'registrada' | 'en_analisis' | 'completada' | 'rechazada',
  datosAdicionales?: {
    codigo_muestra: string;
    id_estacion: string | null;
    id_monitoreo: string | null;
  }
) {
  const supabase = await createClient()

  // 1. Obtener la muestra actual para validar qué parámetros ya están aprobados
  const { data: dbMuestra, error: dbError } = await supabase
    .from('muestras')
    .select('metricas')
    .eq('id', muestraId)
    .single()

  if (dbError || !dbMuestra) {
    return { success: false, error: 'Muestra no encontrada o error de conexión' }
  }

  const dbMetricas = dbMuestra.metricas as Record<string, any> || {}
  const codigoAnalisisFis = await ensureFisAnalysisCode(supabase, {
    ...dbMetricas,
    ...metricasActualizadas,
  })

  // 2. Fusionar métricas de forma segura: si ya estaba aprobado en DB, ignorar lo que manda el frontend
  const metricasSeguras: Record<string, any> = {
    ...metricasActualizadas,
    _codigo_analisis_fis: codigoAnalisisFis,
  }
  Object.keys(metricasSeguras).forEach(ensayo_nombre => {
    if (ensayo_nombre.startsWith('_')) return
    if (dbMetricas[ensayo_nombre]?.aprobado === true) {
      // Restaurar el valor original de la DB para protegerlo de cambios
      metricasSeguras[ensayo_nombre] = dbMetricas[ensayo_nombre]
    }
  })

  // 3. Actualizar tabla muestras (sistema actual JSON con A-FIS-DDMMYY-XXXX)
  const { error } = await supabase
    .from('muestras')
    .update({
      metricas: metricasSeguras,
      estado: nuevoEstado
    })
    .eq('id', muestraId)

  if (error) {
    console.error('Error al guardar resultados de ensayos:', error)
    return { success: false, error: error.message }
  }

  void datosAdicionales

  revalidatePath('/ensayos')
  revalidatePath('/muestras')
  revalidatePath('/revision')
  revalidatePath('/reportes')
  revalidatePath('/')
  return { success: true, codigoAnalisisFis }
}

/**
 * Aprueba una muestra cambiando su estado 'aprobada' a true en la base de datos.
 * Esta acción está protegida para ser invocada solo por roles autorizados (admin o director).
 */
export async function aprobarMuestra(muestraId: string) {
  const supabase = await createClient()

  // 1. Obtener usuario autenticado
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return { success: false, error: 'No autenticado.' }
  }

  // 2. Obtener rol del usuario
  const { data: userData, error: userError } = await supabase
    .from('usuarios')
    .select('rol')
    .eq('id', user.id)
    .single()

  if (userError || !userData) {
    return { success: false, error: 'Usuario no encontrado.' }
  }

  const rol = userData.rol.toLowerCase()
  if (rol !== 'admin' && rol !== 'director' && rol !== 'coordinador') {
    return { success: false, error: 'No autorizado. Solo Admin, Director y Coordinador pueden aprobar muestras.' }
  }

  // 3. Actualizar estado de aprobación
  const { error } = await supabase
    .from('muestras')
    .update({ aprobada: true })
    .eq('id', muestraId)

  if (error) {
    console.error('Error al aprobar muestra:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/ensayos')
  revalidatePath('/muestras')
  revalidatePath('/')
  return { success: true }
}

/**
 * Aprueba todas las muestras completadas de un monitoreo específico.
 */
export async function aprobarMonitoreoCompleto(idMonitoreo: string) {
  const supabase = await createClient()

  // 1. Obtener usuario autenticado y verificar rol
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return { success: false, error: 'No autenticado.' }
  }

  const { data: userData, error: userError } = await supabase
    .from('usuarios')
    .select('rol')
    .eq('id', user.id)
    .single()

  if (userError || !userData) {
    return { success: false, error: 'Usuario no encontrado.' }
  }

  const rol = userData.rol.toLowerCase()
  if (rol !== 'admin' && rol !== 'director' && rol !== 'coordinador') {
    return { success: false, error: 'No autorizado. Solo Admin, Director y Coordinador pueden aprobar monitoreos.' }
  }

  // 2. Actualizar estado de aprobación para todas las muestras completadas del monitoreo
  const { error } = await supabase
    .from('muestras')
    .update({ aprobada: true })
    .eq('id_monitoreo', idMonitoreo)
    .eq('estado', 'completada')

  if (error) {
    console.error('Error al aprobar monitoreo:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/ensayos')
  revalidatePath('/muestras')
  revalidatePath('/')
  return { success: true }
}

