'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { registrarDecisionDirector } from '@/utils/auditLogger'
import { cookies } from 'next/headers'

/**
 * Obtiene las muestras que están en estado 'completada' (listas para ser revisadas).
 * También obtiene las que están 'en_analisis' pero que podrían tener ensayos parcialmente rechazados (para ver historial o si se requiere, aunque por ahora solo mostramos completadas).
 */
export async function getMuestrasParaRevision() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('muestras')
    .select(`
      *,
      estaciones_monitoreo (id, nombre, latitud, longitud, tipo_matriz),
      usuarios!muestras_analista_id_fkey (id, nombre_completo, rol)
    `)
    .eq('estado', 'completada')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error al obtener muestras para revisión:', error)
    return []
  }

  return data || []
}

export interface AuditoriaEnsayo {
  nombre: string
  aprobado: boolean
  observaciones?: string
}

/**
 * Procesa la auditoría de una muestra, actualizando el estado de cada ensayo en el JSONB `metricas`.
 * Si todos los ensayos requeridos son aprobados, la muestra pasa a aprobada=true.
 * Si algún ensayo es rechazado, la muestra vuelve a estado='en_analisis' y aprobada=false.
 */
export async function procesarAuditoriaMuestra(
  muestraId: string,
  auditorias: AuditoriaEnsayo[],
  comentariosGenerales?: string
) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'No autorizado' }

  // 1. Obtener la muestra actual para modificar su JSONB
  const { data: muestra, error: fetchError } = await supabase
    .from('muestras')
    .select('id, codigo_interno, id_monitoreo, metricas, estado')
    .eq('id', muestraId)
    .single()

  if (fetchError || !muestra) {
    return { success: false, error: fetchError?.message || 'Muestra no encontrada' }
  }

  // Obtener perfil del usuario que toma la decisión
  const { data: profile } = await supabase
    .from('usuarios')
    .select('nombre_completo, rol')
    .eq('id', user.id)
    .single()

  const usuarioRolEfectivo = profile?.rol || 'operador'
  const usuarioNombre = profile?.nombre_completo || user.email || 'Director Técnico'

  let metricas = muestra.metricas as Record<string, any>
  let hayRechazos = false

  // 2. Actualizar el estado de cada ensayo auditado en las métricas
  auditorias.forEach(aud => {
    if (metricas[aud.nombre]) {
      metricas[aud.nombre].aprobado = aud.aprobado
      
      if (!aud.aprobado) {
        hayRechazos = true
        metricas[aud.nombre].observaciones = aud.observaciones || null
        delete metricas[aud.nombre].fecha_aprobacion
      } else {
        metricas[aud.nombre].observaciones = null // Limpiar observaciones previas si se aprueba
        metricas[aud.nombre].fecha_aprobacion = new Date().toISOString()
      }
    }
  })

  // 3. Determinar el nuevo estado global de la muestra
  // Si hay algún rechazo, la muestra se devuelve al analista ('en_analisis')
  const nuevoEstado = hayRechazos ? 'en_analisis' : 'completada'
  // Si no hay rechazos y todos los ensayos asignados están aprobados, entonces la muestra está aprobada.
  const ensayosAsignados = Object.values(metricas).filter(m => m.asignado)
  const todosAprobados = ensayosAsignados.every(m => m.aprobado === true)
  const estaTotalmenteAprobada = todosAprobados && !hayRechazos

  if (estaTotalmenteAprobada) {
    metricas['_fecha_aprobacion'] = new Date().toISOString()
  } else {
    delete metricas['_fecha_aprobacion']
  }

  // 4. Actualizar en Supabase
  const { error: updateError } = await supabase
    .from('muestras')
    .update({
      metricas: metricas,
      estado: nuevoEstado,
      aprobada: estaTotalmenteAprobada
    })
    .eq('id', muestraId)

  if (updateError) return { success: false, error: updateError.message }

  // 5. Registrar auditoría forense inmutable de decisión de Dirección (ISO/IEC 17025)
  try {
    const accionTexto = estaTotalmenteAprobada 
      ? 'APROBACION_TOTAL' 
      : (hayRechazos ? 'RECHAZO_PARCIAL' : 'REVISION_PARCIAL')

    await registrarDecisionDirector({
      id_monitoreo: muestra.id_monitoreo || muestra.codigo_interno || muestraId,
      usuario_id: user.id,
      usuario_nombre: usuarioNombre,
      usuario_rol: usuarioRolEfectivo,
      accion: accionTexto,
      detalles: {
        modulo: 'ENSAYOS',
        tipo_decision: estaTotalmenteAprobada ? 'APROBACION' : 'RECHAZO',
        entidad_codigo: muestra.codigo_interno || muestra.id_monitoreo || 'Muestra',
        entidad_id: muestraId,
        justificacion: comentariosGenerales || (estaTotalmenteAprobada ? 'Ensayos aprobados conforme a especificaciones' : 'Parámetros devueltos para re-análisis'),
        ensayos_revisados: auditorias,
        hay_rechazos: hayRechazos,
        es_simulacion: false,
        normativa: 'ISO/IEC 17025:2017 Cláusula 7.8 (Autorización e informe de resultados)'
      }
    })
  } catch (err) {
    console.error('Error al registrar auditoría en procesarAuditoriaMuestra:', err)
  }

  revalidatePath('/revision')
  revalidatePath('/ensayos')
  revalidatePath('/reportes')
  revalidatePath('/auditoria')
  return { success: true }
}
