'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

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
      estaciones_monitoreo (id, nombre, tipo_matriz)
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

  const { error } = await supabase
    .from('muestras')
    .update({
      metricas: metricasActualizadas,
      estado: nuevoEstado
    })
    .eq('id', muestraId)

  if (error) {
    console.error('Error al guardar asignación de ensayos:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/ensayos')
  revalidatePath('/muestras')
  revalidatePath('/')
  return { success: true }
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

  // 2. Fusionar métricas de forma segura: si ya estaba aprobado en DB, ignorar lo que manda el frontend
  const metricasSeguras = { ...metricasActualizadas }
  Object.keys(metricasSeguras).forEach(ensayo_nombre => {
    if (dbMetricas[ensayo_nombre]?.aprobado === true) {
      // Restaurar el valor original de la DB para protegerlo de cambios
      metricasSeguras[ensayo_nombre] = dbMetricas[ensayo_nombre]
    }
  })

  // 3. Actualizar tabla muestras (sistema actual JSON)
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

  // 4. Insertar/Actualizar en la nueva tabla relacional resultados_analisis
  if (datosAdicionales) {
    const recordsToUpsert: any[] = [];
    Object.entries(metricasSeguras).forEach(([ensayo_nombre, metrica]) => {
      if (metrica.resultado !== undefined && metrica.resultado !== null && metrica.resultado !== '') {
        recordsToUpsert.push({
          muestra_id: muestraId,
          codigo_muestra: datosAdicionales.codigo_muestra,
          id_estacion: datosAdicionales.id_estacion,
          id_monitoreo: datosAdicionales.id_monitoreo,
          ensayo_nombre: ensayo_nombre,
          metodo: metrica.metodo || null,
          resultado: metrica.resultado.toString(),
          fecha_analisis: metrica.fecha_analisis || new Date().toISOString()
        });
      }
    });

    if (recordsToUpsert.length > 0) {
      const { error: upsertError } = await supabase
        .from('resultados_analisis')
        .upsert(recordsToUpsert, { onConflict: 'muestra_id,ensayo_nombre' });
        
      if (upsertError) {
        console.error('Error al insertar en resultados_analisis:', upsertError);
      }
    }
  }

  revalidatePath('/ensayos')
  revalidatePath('/muestras')
  revalidatePath('/')
  return { success: true }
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

