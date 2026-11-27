'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export async function getSolicitudes() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('solicitudes_servicio')
    .select(`
      *,
      clientes (nombre_empresa, nit)
    `)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error al obtener solicitudes:', error)
    return []
  }

  return data || []
}

export async function getClientes() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('clientes')
    .select('id, nombre_empresa, nit')
    .order('nombre_empresa', { ascending: true })

  if (error) {
    console.error('Error al obtener clientes:', error)
    return []
  }
  return data || []
}

export async function crearSolicitud(formData: FormData) {
  const supabase = await createClient()
  
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: 'Usuario no autenticado o sesión expirada. Por favor inicie sesión nuevamente.' }
  }
  
  const radicado = formData.get('radicado') as string
  const tipo_solicitud = formData.get('tipo_solicitud') as string
  const cliente_id = formData.get('cliente_id') as string | null
  const pdfFile = formData.get('pdf_file') as File | null
  const detallesStr = formData.get('detalles') as string
  
  let archivo_pdf_url = null
  
  // Subir archivo a Supabase Storage (bucket: autorizaciones_servicio)
  if (pdfFile && pdfFile.size > 0) {
    const fileExt = pdfFile.name.split('.').pop()
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
    const filePath = `autorizaciones/${fileName}`
    
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('autorizaciones_servicio')
      .upload(filePath, pdfFile)
      
    if (uploadError) {
      console.error('Error uploading PDF:', uploadError)
      return { success: false, error: 'Error al subir el archivo PDF: ' + uploadError.message }
    }
    
    const { data: { publicUrl } } = supabase.storage
      .from('autorizaciones_servicio')
      .getPublicUrl(filePath)
      
    archivo_pdf_url = publicUrl
  }

  const detalles = detallesStr ? JSON.parse(detallesStr) : {}
  let final_cliente_id = cliente_id

  if (cliente_id === 'SUBDIRECCION_TECNICA') {
    final_cliente_id = null
    detalles.cliente_interno = 'SUBDIRECCIÓN TÉCNICA DS EPA'
  }

  const { data, error } = await supabase
    .from('solicitudes_servicio')
    .insert({
      radicado,
      tipo_solicitud,
      cliente_id: final_cliente_id || null,
      archivo_pdf_url,
      detalles,
      estado: 'radicada'
    })
    .select()
    .single()

  if (error) {
    console.error('Error al crear solicitud:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/solicitudes')
  return { success: true, data }
}

export async function eliminarSolicitud(id: string, motivo: string) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'No autorizado' }

  // 1. Obtener la solicitud
  const { data: solicitud, error: getError } = await supabase
    .from('solicitudes_servicio')
    .select('*')
    .eq('id', id)
    .single()

  if (getError || !solicitud) {
    return { success: false, error: 'Solicitud no encontrada' }
  }

  // 2. Registrar en auditoria_eliminaciones
  const { error: auditError } = await supabase
    .from('auditoria_eliminaciones')
    .insert({
      tabla_afectada: 'solicitudes_servicio',
      registro_id: id,
      datos_eliminados: solicitud,
      eliminado_por: user.id,
      motivo
    })

  if (auditError) {
    console.error('Error en auditoría:', auditError)
    return { success: false, error: 'No se pudo registrar la auditoría' }
  }

  // 3. Eliminar la solicitud
  const { error: deleteError } = await supabase
    .from('solicitudes_servicio')
    .delete()
    .eq('id', id)

  if (deleteError) {
    console.error('Error al eliminar solicitud:', deleteError)
    return { success: false, error: 'Error al eliminar la solicitud' }
  }

  // 4. Eliminar el archivo adjunto de Supabase Storage (si existe)
  if (solicitud.archivo_pdf_url) {
    try {
      const url = solicitud.archivo_pdf_url
      const pathParts = url.split('/public/autorizaciones_servicio/')
      if (pathParts.length === 2) {
        const filePath = pathParts[1]
        const { error: storageError } = await supabase.storage
          .from('autorizaciones_servicio')
          .remove([filePath])
          
        if (storageError) {
          console.error('Error eliminando archivo PDF de storage:', storageError)
        }
      }
    } catch (e) {
      console.error('Error procesando URL del archivo PDF:', e)
    }
  }

  revalidatePath('/solicitudes')
  return { success: true }
}
