import { createClient } from '@/utils/supabase/server'
import crypto from 'crypto'

export interface RegistroSesion {
  id: string
  usuario_id: string
  usuario_nombre: string
  usuario_rol: string
  email?: string
  fecha_ingreso: string
  fecha_salida: string | null
  ultima_actividad: string
  duracion_segundos: number | null
  duracion_texto: string
  dispositivo: string
  ip_address: string
  estado: 'activa' | 'finalizada'
  firma_digital?: string
}

/**
 * Formatea segundos a texto amigable (ej: "2h 15m 30s")
 */
export function formatearDuracion(segundos: number): string {
  if (segundos < 60) return `${segundos} seg`
  const minutos = Math.floor(segundos / 60)
  const segRestantes = segundos % 60
  if (minutos < 60) return `${minutos} min ${segRestantes > 0 ? `${segRestantes}s` : ''}`
  const horas = Math.floor(minutos / 60)
  const minRestantes = minutos % 60
  return `${horas}h ${minRestantes}m ${segRestantes > 0 ? `${segRestantes}s` : ''}`
}

/**
 * Registra el inicio de sesión en la bitácora de auditoría
 */
export async function registrarIngresoSesion(params: {
  usuarioId: string
  usuarioNombre: string
  usuarioRol: string
  email?: string
  dispositivo?: string
  ipAddress?: string
}): Promise<string> {
  const supabase = await createClient()
  const sesionId = crypto.randomUUID()
  const fechaIngreso = new Date().toISOString()

  // POLÍTICA DE SESIÓN ÚNICA (Anti-Doble Ingreso en diferentes computadores):
  // Buscar todas las sesiones previas activas del usuario y finalizarlas antes de registrar la nueva.
  try {
    const { data: sesionesPrevias } = await supabase
      .from('auditoria_resultados')
      .select('*')
      .eq('accion', 'INGRESO_SESION')
      .eq('usuario_id', params.usuarioId)

    if (sesionesPrevias && sesionesPrevias.length > 0) {
      for (const prev of sesionesPrevias) {
        const dPrev = prev.detalles || {}
        if (dPrev.estado === 'activa' && !dPrev.fecha_salida) {
          const inicioMs = new Date(dPrev.fecha_ingreso || prev.created_at).getTime()
          const finMs = new Date(fechaIngreso).getTime()
          const duracionSeg = Math.max(0, Math.round((finMs - inicioMs) / 1000))
          const detallesCerrados = {
            ...dPrev,
            estado: 'finalizada',
            fecha_salida: fechaIngreso,
            duracion_segundos: duracionSeg,
            duracion_texto: formatearDuracion(duracionSeg),
            motivo_cierre: 'Desplazada por nuevo inicio de sesión en otro dispositivo (Política de Sesión Única)'
          }
          const hashCierre = crypto.createHash('sha256')
            .update(`DISPLACED|${prev.id_monitoreo}|${fechaIngreso}|${duracionSeg}`)
            .digest('hex')

          await supabase
            .from('auditoria_resultados')
            .update({
              detalles: detallesCerrados,
              firma_digital: `SHA256:${hashCierre}`
            })
            .eq('id', prev.id)
        }
      }
    }
  } catch (err) {
    console.error('Error cerrando sesiones previas en política de sesión única:', err)
  }

  const hash = crypto.createHash('sha256')
    .update(`LOGIN|${sesionId}|${params.usuarioId}|${fechaIngreso}`)
    .digest('hex')

  const detalles = {
    modulo: 'SEGURIDAD_ACCESO',
    tipo_evento: 'LOGIN',
    sesion_id: sesionId,
    fecha_ingreso: fechaIngreso,
    fecha_salida: null,
    ultima_actividad: fechaIngreso,
    duracion_segundos: null,
    duracion_texto: 'En curso',
    email: params.email || '',
    dispositivo: params.dispositivo || 'Navegador Web',
    ip_address: params.ipAddress || '127.0.0.1',
    estado: 'activa',
    normativa: 'ISO/IEC 17025:2017 Cláusula 7.11 (Control de accesos y registros de inicio de sesión)'
  }

  // Guardamos en auditoria_resultados garantizando compatibilidad con el esquema en Supabase
  try {
    await supabase.from('auditoria_resultados').insert({
      id_monitoreo: `SES-${sesionId.slice(0, 8)}`,
      usuario_id: params.usuarioId,
      usuario_nombre: params.usuarioNombre,
      usuario_rol: params.usuarioRol,
      accion: 'INGRESO_SESION',
      detalles: detalles,
      firma_digital: `SHA256:${hash}`,
      created_at: fechaIngreso
    })
  } catch (err) {
    console.error('Error registrando ingreso de sesión en auditoría:', err)
  }

  return sesionId
}

/**
 * Verifica si una sesión específica continúa en estado 'activa' dentro de auditoria_resultados.
 * Si otro dispositivo inició sesión con el mismo usuario o el Admin cerró la sesión, retorna false.
 */
export async function verificarSesionActivaValida(sesionId: string, usuarioId: string): Promise<boolean> {
  if (!sesionId || !usuarioId) return false
  const supabase = await createClient()
  const idMonitoreoBuscado = sesionId.startsWith('SES-') ? sesionId : `SES-${sesionId.slice(0, 8)}`

  const { data: logIngreso, error } = await supabase
    .from('auditoria_resultados')
    .select('id, usuario_id, detalles')
    .eq('accion', 'INGRESO_SESION')
    .eq('usuario_id', usuarioId)
    .eq('id_monitoreo', idMonitoreoBuscado)
    .maybeSingle()

  if (error || !logIngreso) return false
  const d = logIngreso.detalles || {}
  if (d.estado !== 'activa' || d.fecha_salida) {
    return false
  }
  return true
}

/**
 * Registra el cierre de sesión y calcula el tiempo de uso total
 */
export async function registrarSalidaSesion(sesionId: string, usuarioId?: string) {
  if (!sesionId) return
  const supabase = await createClient()
  const fechaSalida = new Date().toISOString()

  // Buscar el registro de inicio de sesión
  const idMonitoreoBuscado = sesionId.startsWith('SES-') ? sesionId : `SES-${sesionId.slice(0, 8)}`
  const { data: logIngreso } = await supabase
    .from('auditoria_resultados')
    .select('*')
    .eq('id_monitoreo', idMonitoreoBuscado)
    .single()

  if (logIngreso && logIngreso.detalles) {
    const fechaInicioMs = new Date(logIngreso.detalles.fecha_ingreso || logIngreso.created_at).getTime()
    const fechaSalidaMs = new Date(fechaSalida).getTime()
    const duracionSegundos = Math.max(0, Math.round((fechaSalidaMs - fechaInicioMs) / 1000))
    const duracionTexto = formatearDuracion(duracionSegundos)

    const detallesActualizados = {
      ...logIngreso.detalles,
      fecha_salida: fechaSalida,
      duracion_segundos: duracionSegundos,
      duracion_texto: duracionTexto,
      estado: 'finalizada'
    }

    const hashSalida = crypto.createHash('sha256')
      .update(`LOGOUT|${sesionId}|${fechaSalida}|${duracionSegundos}`)
      .digest('hex')

    // Actualizamos el registro de sesión
    await supabase
      .from('auditoria_resultados')
      .update({
        detalles: detallesActualizados,
        firma_digital: `SHA256:${hashSalida}`
      })
      .eq('id', logIngreso.id)
  }
}

/**
 * Obtiene el historial consolidado de sesiones de acceso
 */
export async function obtenerHistorialSesiones() {
  const supabase = await createClient()

  const { data: logs, error } = await supabase
    .from('auditoria_resultados')
    .select('*')
    .eq('accion', 'INGRESO_SESION')
    .order('created_at', { ascending: false })
    .limit(150)

  if (error || !logs) return []

  const ahoraMs = Date.now()

  return logs.map((log: any) => {
    const d = log.detalles || {}
    const fechaIngreso = d.fecha_ingreso || log.created_at
    const fechaSalida = d.fecha_salida || null
    let duracionTexto = d.duracion_texto || 'En curso'
    let duracionSeg = d.duracion_segundos

    // Si la sesión sigue activa, calcular tiempo transcurrido en tiempo real
    if (!fechaSalida) {
      const transcurrido = Math.max(0, Math.round((ahoraMs - new Date(fechaIngreso).getTime()) / 1000))
      // Si lleva más de 24 horas sin cerrar, marcarla como cerrada por timeout
      if (transcurrido > 86400) {
        duracionTexto = '> 24 horas (Inactiva)'
      } else {
        duracionTexto = `${formatearDuracion(transcurrido)} (En curso)`
      }
    }

    return {
      id: log.id,
      sesion_id: d.sesion_id || log.id_monitoreo,
      usuario_id: log.usuario_id,
      usuario_nombre: log.usuario_nombre,
      usuario_rol: log.usuario_rol,
      email: d.email || '',
      fecha_ingreso: fechaIngreso,
      fecha_salida: fechaSalida,
      duracion_segundos: duracionSeg,
      duracion_texto: duracionTexto,
      dispositivo: d.dispositivo || 'Navegador Web',
      ip_address: d.ip_address || '127.0.0.1',
      motivo_cierre: d.motivo_cierre || null,
      estado: fechaSalida ? 'finalizada' : (Date.now() - new Date(fechaIngreso).getTime() > 86400000 ? 'cerrada_inactividad' : 'activa'),
      firma_digital: log.firma_digital
    }
  })
}
