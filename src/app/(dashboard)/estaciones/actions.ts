'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export interface EstacionConMetricas {
  id: string
  nombre: string
  latitud: number
  longitud: number
  tipo_matriz: string
  codigo_estacion: string
  fotos: string[]
  created_at: string
  cantidadMuestras: number
  fechaUltimoMonitoreo: string | null
}

/**
 * Obtiene todas las estaciones de monitoreo mapeadas con su número de muestras y fecha de último monitoreo.
 */
export async function getEstacionesConMetricas(): Promise<EstacionConMetricas[]> {
  const supabase = await createClient()

  // 1. Obtener todas las estaciones ordenadas por creación
  const { data: estaciones, error: estError } = await supabase
    .from('estaciones_monitoreo')
    .select('*')
    .order('created_at', { ascending: true })

  if (estError) {
    console.error('Error al obtener estaciones:', estError)
    return []
  }

  if (!estaciones) return []

  // Migrar tipo_matriz = 'AGUA' a 'Agua Superficial' en la base de datos automáticamente
  const tieneAgua = estaciones.some(e => e.tipo_matriz === 'AGUA')
  if (tieneAgua) {
    console.log('Migrando matrices antiguas AGUA a Agua Superficial...')
    await supabase
      .from('estaciones_monitoreo')
      .update({ tipo_matriz: 'Agua Superficial' })
      .eq('tipo_matriz', 'AGUA')
    
    estaciones.forEach(e => {
      if (e.tipo_matriz === 'AGUA') {
        e.tipo_matriz = 'Agua Superficial'
      }
    })
  }

  // Calcular el formato del código: EST-MMYY-00X
  const fecha = new Date()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const anioCorto = String(fecha.getFullYear()).slice(-2)
  const patronPrefijo = `EST-${mes}${anioCorto}-`

  // Si hay alguna estación que no coincida con el formato nuevo, actualizaremos TODAS en lote secuencialmente
  const necesitaActualizar = estaciones.some(e => !e.codigo_estacion || !e.codigo_estacion.startsWith(patronPrefijo))

  if (necesitaActualizar) {
    console.log('Migrando códigos de estaciones existentes al formato EST-MMYY-00X...')
    for (let i = 0; i < estaciones.length; i++) {
      const nuevoCodigo = `${patronPrefijo}${String(i + 1).padStart(3, '0')}`
      await supabase
        .from('estaciones_monitoreo')
        .update({ codigo_estacion: nuevoCodigo })
        .eq('id', estaciones[i].id)
      estaciones[i].codigo_estacion = nuevoCodigo
    }
  }

  // Volver a ordenar por created_at descendiente para mostrar los más nuevos primero en la tabla
  estaciones.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

  // 2. Obtener muestras básicas para calcular conteos y fechas
  const { data: muestras, error: mError } = await supabase
    .from('muestras')
    .select('estacion_id, fecha_recoleccion')

  if (mError) {
    console.error('Error al obtener muestras para métricas:', mError)
  }

  // 3. Mapear y procesar las métricas
  return estaciones.map(est => {
    const codigo = est.codigo_estacion
    
    // Filtrar muestras asociadas a esta estación
    const muestrasDeEstacion = muestras ? muestras.filter(m => m.estacion_id === est.id) : []
    const cantidadMuestras = muestrasDeEstacion.length

    // Obtener la fecha más reciente de monitoreo
    let fechaUltimoMonitoreo: string | null = null
    if (cantidadMuestras > 0) {
      const fechasValidas = muestrasDeEstacion
        .map(m => m.fecha_recoleccion)
        .filter(f => !!f)
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())
      
      if (fechasValidas.length > 0) {
        fechaUltimoMonitoreo = fechasValidas[0]
      }
    }

    return {
      id: est.id,
      nombre: est.nombre,
      latitud: Number(est.latitud) || 0,
      longitud: Number(est.longitud) || 0,
      tipo_matriz: est.tipo_matriz || 'Agua Superficial',
      codigo_estacion: codigo,
      fotos: est.fotos || [],
      created_at: est.created_at,
      cantidadMuestras,
      fechaUltimoMonitoreo
    }
  })
}

/**
 * Crea una nueva estación de monitoreo. Autogenera el código único si es necesario.
 */
export async function crearEstacion(datos: {
  nombre: string
  latitud: number
  longitud: number
  tipoMatriz: string
  fotos: string[]
}) {
  const supabase = await createClient()

  // 1. Validar sesión
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'No autenticado' }

  // 2. Autogenerar código único secuencial: EST-MMYY-00X
  const fecha = new Date()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const anioCorto = String(fecha.getFullYear()).slice(-2)
  const patronPrefijo = `EST-${mes}${anioCorto}-`

  const { data: existentes } = await supabase
    .from('estaciones_monitoreo')
    .select('codigo_estacion')
  
  let maxNum = 0
  if (existentes) {
    existentes.forEach(e => {
      if (e.codigo_estacion && e.codigo_estacion.startsWith(patronPrefijo)) {
        const num = parseInt(e.codigo_estacion.replace(patronPrefijo, ''), 10)
        if (!isNaN(num) && num > maxNum) maxNum = num
      }
    })
  }
  const codigo_estacion = `${patronPrefijo}${String(maxNum + 1).padStart(3, '0')}`

  // 3. Insertar estación
  const { data, error } = await supabase
    .from('estaciones_monitoreo')
    .insert({
      nombre: datos.nombre,
      latitud: datos.latitud,
      longitud: datos.longitud,
      tipo_matriz: datos.tipoMatriz,
      codigo_estacion,
      fotos: datos.fotos
    })
    .select()
    .single()

  if (error) {
    console.error('Error al crear estación:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/estaciones')
  revalidatePath('/muestras')
  revalidatePath('/')
  return { success: true, data }
}

/**
 * Actualiza una estación de monitoreo existente.
 */
export async function actualizarEstacion(id: string, datos: {
  nombre: string
  latitud: number
  longitud: number
  tipoMatriz: string
  codigoEstacion: string
  fotos: string[]
}) {
  const supabase = await createClient()

  // 1. Validar sesión
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'No autenticado' }

  // 2. Actualizar
  const { error } = await supabase
    .from('estaciones_monitoreo')
    .update({
      nombre: datos.nombre,
      latitud: datos.latitud,
      longitud: datos.longitud,
      tipo_matriz: datos.tipoMatriz,
      codigo_estacion: datos.codigoEstacion,
      fotos: datos.fotos
    })
    .eq('id', id)

  if (error) {
    console.error('Error al actualizar estación:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/estaciones')
  revalidatePath('/muestras')
  revalidatePath('/')
  return { success: true }
}

/**
 * Elimina una estación de monitoreo si no tiene muestras asociadas.
 */
export async function eliminarEstacion(id: string, motivo: string) {
  const supabase = await createClient()

  // 1. Validar sesión
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'No autenticado' }

  // 2. Validar que no tenga muestras asociadas (para cumplir la restricción de integridad referencial)
  const { data: muestras, error: mError } = await supabase
    .from('muestras')
    .select('id')
    .eq('estacion_id', id)
    .limit(1)

  if (mError) {
    console.error('Error al verificar integridad de muestras:', mError)
  }

  if (muestras && muestras.length > 0) {
    return { 
      success: false, 
      error: 'No se puede eliminar esta estación de monitoreo porque contiene muestras asociadas. Elimina primero las muestras asociadas en el módulo correspondiente.' 
    }
  }

  // 2.5 Obtener datos de la estación antes de eliminarla
  const { data: estacion } = await supabase.from('estaciones_monitoreo').select('*').eq('id', id).single()
  if (!estacion) return { success: false, error: 'Estación no encontrada' }

  // 2.6 Guardar en auditoría
  const { error: auditError } = await supabase.from('auditoria_eliminaciones').insert({
    tabla_afectada: 'estaciones_monitoreo',
    registro_id: id,
    datos_eliminados: estacion,
    eliminado_por: user.id,
    motivo: motivo
  })

  if (auditError) {
    console.error('Error al registrar auditoría de estación:', auditError)
    return { success: false, error: 'Error al registrar auditoría: ' + auditError.message }
  }

  // 3. Eliminar la estación
  const { error } = await supabase
    .from('estaciones_monitoreo')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error al eliminar estación:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/estaciones')
  revalidatePath('/muestras')
  revalidatePath('/')
  return { success: true }
}
