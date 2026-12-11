import { createClient } from '@/utils/supabase/server'
import crypto from 'crypto'

export interface DetallesDecision {
  modulo: 'ENSAYOS' | 'INVENTARIO' | 'RETESTEOS' | 'USUARIOS' | 'RECEPCION' | 'CALIBRACION' | 'VALIDACION_METODOS' | 'MICROBIOLOGIA'
  tipo_decision: 'APROBACION' | 'RECHAZO' | 'MODIFICACION' | 'AUTORIZACION' | 'SUSPENSION'
  entidad_codigo: string
  entidad_id?: string
  justificacion?: string
  motivo_rechazo?: string
  datos_previos?: any
  datos_nuevos?: any
  normativa?: string
  es_simulacion?: boolean
  observaciones?: string
  [key: string]: any
}

export interface RegistroAuditoriaDirector {
  id?: string
  id_monitoreo: string
  usuario_id: string
  usuario_nombre: string
  usuario_rol: string
  accion: string
  detalles: DetallesDecision
  firma_digital?: string
  created_at?: string
}

/**
 * Genera un sello criptográfico SHA-256 para garantizar la integridad y no repudio (ISO/IEC 17025:2017)
 */
export function generarFirmaDigital(payload: {
  id_monitoreo: string
  usuario_id: string
  accion: string
  fecha: string
  detalles: any
}): string {
  const dataString = `${payload.id_monitoreo}|${payload.usuario_id}|${payload.accion}|${payload.fecha}|${JSON.stringify(payload.detalles)}`
  const hash = crypto.createHash('sha256').update(dataString).digest('hex')
  return `SHA256:${hash}`
}

/**
 * Registra de forma inmutable una decisión tomada por el rol de Director (o Admin simulando Director)
 * Cumple con ISO/IEC 17025:2017 Cláusula 7.8, 7.11 y 8.4
 */
export async function registrarDecisionDirector(registro: {
  id_monitoreo: string
  usuario_id: string
  usuario_nombre: string
  usuario_rol: string
  accion: string
  detalles: DetallesDecision
}) {
  const supabase = await createClient()
  const fechaIso = new Date().toISOString()

  const firmaDigital = generarFirmaDigital({
    id_monitoreo: registro.id_monitoreo,
    usuario_id: registro.usuario_id,
    accion: registro.accion,
    fecha: fechaIso,
    detalles: registro.detalles
  })

  // Enriquecer metadatos ISO 17025
  const detallesEnriquecidos: DetallesDecision = {
    ...registro.detalles,
    normativa: registro.detalles.normativa || 'ISO/IEC 17025:2017 Cláusula 7.8 / 7.11 (Control de datos y autorización)',
    timestamp_local: new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' }),
    hash_verificacion: firmaDigital
  }

  const { data, error } = await supabase
    .from('auditoria_resultados')
    .insert({
      id_monitoreo: registro.id_monitoreo,
      usuario_id: registro.usuario_id,
      usuario_nombre: registro.usuario_nombre,
      usuario_rol: registro.usuario_rol,
      accion: registro.accion,
      detalles: detallesEnriquecidos,
      firma_digital: firmaDigital,
      created_at: fechaIso
    })
    .select()
    .single()

  if (error) {
    console.error('Error al registrar auditoría de decisión de dirección:', error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}
