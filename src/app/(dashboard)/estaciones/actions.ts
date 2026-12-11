'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import {
  detectStationCategory,
  generateStationCode,
  getNextStationConsecutive,
  validateStationCode,
  type StationCategory,
} from '@/utils/limsCodes'

export interface EstacionConMetricas {
  id: string
  nombre: string
  latitud: number
  longitud: number
  tipo_matriz: string
  codigo_estacion: string
  categoria_estacion: StationCategory
  zona: string | null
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

  // 2. Obtener muestras básicas para calcular conteos y fechas (preservando códigos oficiales)
  const { data: muestras, error: mError } = await supabase
    .from('muestras')
    .select('estacion_id, fecha_recoleccion')

  if (mError) {
    console.error('Error al obtener muestras para métricas:', mError)
  }

  estaciones.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

  // 3. Mapear y procesar las métricas
  return estaciones.map(est => {
    const codigo = est.codigo_estacion || 'S/C'
    const detectedCat =
      (est.categoria_estacion as StationCategory | null) ||
      detectStationCategory(codigo) ||
      'cartagena_localidad'

    const muestrasDeEstacion = muestras ? muestras.filter(m => m.estacion_id === est.id) : []
    const cantidadMuestras = muestrasDeEstacion.length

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
      categoria_estacion: detectedCat,
      zona: est.zona || null,
      fotos: est.fotos || [],
      created_at: est.created_at,
      cantidadMuestras,
      fechaUltimoMonitoreo
    }
  })
}

/**
 * Crea una nueva estación de monitoreo siguiendo las 4 estructuras oficiales:
 * EST-LX-MMYY-XXX, EST-CEXXX-MMYY-XX, EST-CIXXX-MMYY-XX, EST-PE-YY-XXX.
 */
export async function crearEstacion(datos: {
  nombre: string
  latitud: number
  longitud: number
  tipoMatriz: string
  fotos: string[]
  categoriaEstacion?: StationCategory
  localityNumber?: number
  clientConsecutive?: number
  zona?: string
}) {
  const supabase = await createClient()

  // 1. Validar sesión
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'No autenticado' }

  // 2. Autogenerar código único secuencial oficial
  const fecha = new Date()
  const categoria: StationCategory = datos.categoriaEstacion || 'cartagena_localidad'
  const localityNumber = Math.max(1, Number(datos.localityNumber) || 1)
  const clientConsecutive = Math.max(1, Number(datos.clientConsecutive) || 1)

  const { data: existentes } = await supabase
    .from('estaciones_monitoreo')
    .select('codigo_estacion')

  const existingCodes = (existentes || [])
    .map(e => e.codigo_estacion)
    .filter((c): c is string => Boolean(c))

  let codigo_estacion = ''
  if (categoria === 'cartagena_localidad') {
    const seq = getNextStationConsecutive(existingCodes, {
      category: 'cartagena_localidad',
      localityNumber,
      date: fecha,
    })
    codigo_estacion = generateStationCode({
      category: 'cartagena_localidad',
      localityNumber,
      stationConsecutive: seq,
      date: fecha,
    })
  } else if (categoria === 'cliente_externo') {
    const seq = getNextStationConsecutive(existingCodes, {
      category: 'cliente_externo',
      clientConsecutive,
      date: fecha,
    })
    codigo_estacion = generateStationCode({
      category: 'cliente_externo',
      clientConsecutive,
      stationConsecutive: seq,
      date: fecha,
    })
  } else if (categoria === 'cliente_interno') {
    const seq = getNextStationConsecutive(existingCodes, {
      category: 'cliente_interno',
      clientConsecutive,
      date: fecha,
    })
    codigo_estacion = generateStationCode({
      category: 'cliente_interno',
      clientConsecutive,
      stationConsecutive: seq,
      date: fecha,
    })
  } else {
    const seq = getNextStationConsecutive(existingCodes, {
      category: 'prueba_evaluacion',
      date: fecha,
    })
    codigo_estacion = generateStationCode({
      category: 'prueba_evaluacion',
      testConsecutive: seq,
      date: fecha,
    })
  }

  // 3. Insertar estación
  const { data, error } = await supabase
    .from('estaciones_monitoreo')
    .insert({
      nombre: datos.nombre,
      latitud: datos.latitud,
      longitud: datos.longitud,
      tipo_matriz: datos.tipoMatriz,
      codigo_estacion,
      categoria_estacion: categoria,
      zona: datos.zona || null,
      fotos: datos.fotos
    })
    .select()
    .single()

  if (error) {
    console.error('Error al crear estación:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/estaciones')
  revalidatePath('/monitoreos')
  revalidatePath('/microbiologia')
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
  zona?: string | null
  fotos: string[]
}) {
  const supabase = await createClient()

  // 1. Validar sesión
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'No autenticado' }

  const normalizedCode = (datos.codigoEstacion || '').trim().toUpperCase()
  if (!validateStationCode(normalizedCode)) {
    return {
      success: false,
      error: 'Código de estación inválido. Use EST-LX-MMYY-XXX, EST-CEXXX-MMYY-XX, EST-CIXXX-MMYY-XX o EST-PE-YY-XXX.'
    }
  }
  const categoria_estacion = detectStationCategory(normalizedCode) || 'cartagena_localidad'

  // 2. Actualizar
  const { error } = await supabase
    .from('estaciones_monitoreo')
    .update({
      nombre: datos.nombre,
      latitud: datos.latitud,
      longitud: datos.longitud,
      tipo_matriz: datos.tipoMatriz,
      codigo_estacion: normalizedCode,
      categoria_estacion,
      zona: datos.zona ?? null,
      fotos: datos.fotos
    })
    .eq('id', id)

  if (error) {
    console.error('Error al actualizar estación:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/estaciones')
  revalidatePath('/monitoreos')
  revalidatePath('/microbiologia')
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
