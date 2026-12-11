'use server'

import { createClient } from '@/utils/supabase/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import {
  generateCalibrationCode,
  getNextCalibrationSeq,
  resolveCalibrationAssetCategory,
  validateCalibrationCode,
} from '@/utils/limsCodes'

function createAdminClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export interface ProveedorCalibracion {
  id: string
  nombre: string
  nit_o_registro: string | null
  contacto: string | null
  telefono: string | null
  email: string | null
  created_at: string
}

export interface EquipoCalibracion {
  id: string
  codigo_interno: string
  codigo_calibracion: string | null
  nombre: string
  tipo: string
  marca: string | null
  modelo: string | null
  equipo_matrix: string | null
  caracteristicas: string | null
  fotos: string[]
  estado_calibracion: 'calibrado' | 'vencido' | 'mantenimiento' | 'no_calibrado' | 'no_requiere' | 'dar_de_baja'
  ultima_calibracion: string | null
  frecuencia_meses: number
  proxima_calibracion: string | null
  proveedor_compra: string | null
  proveedor_calibracion: string | null
  certificado_calibracion: string | null
  certificado_calidad: string | null
  created_at: string
  fecha_ingreso: string
}

export async function getEquipos(): Promise<EquipoCalibracion[]> {
  const adminSupabase = createAdminClient()
  
  const { data: equiposData, error: equiposError } = await adminSupabase
    .from('equipos')
    .select('*')
    .order('created_at', { ascending: false })

  if (equiposError) {
    console.error('Error fetching equipos:', equiposError)
    return []
  }

  // Actualizar estados dinámicamente
  const hoy = new Date()
  
  const equiposActualizados = (equiposData || []).map(eq => {
    let estado = eq.estado_calibracion
    if (eq.proxima_calibracion) {
      const fechaProx = new Date(eq.proxima_calibracion)
      if (fechaProx < hoy && !['mantenimiento', 'no_calibrado', 'no_requiere', 'dar_de_baja'].includes(estado)) {
        estado = 'vencido'
      }
    }
    
    return { 
      ...eq, 
      estado_calibracion: estado
    }
  })

  return equiposActualizados as EquipoCalibracion[]
}

function calcularProximaCalibracion(ultimaFechaStr: string, meses: number): string {
  const date = new Date(ultimaFechaStr)
  date.setMonth(date.getMonth() + meses)
  return date.toISOString().split('T')[0]
}

export async function crearEquipo(formData: FormData) {
  const userSupabase = await createClient()
  const adminSupabase = createAdminClient()

  const tipo = (formData.get('tipo') as string) || 'Equipo'
  const assetCategory = resolveCalibrationAssetCategory(tipo)
  const internalPrefix = assetCategory === 'INST' ? 'INST' : 'EQ'

  // 1. Obtener todos los equipos para generar código interno y CCAL continuo sin reinicio anual
  const { data: todosEquipos } = await adminSupabase
    .from('equipos')
    .select('codigo_interno, codigo_calibracion')

  let nuevoNumero = 1
  if (todosEquipos && todosEquipos.length > 0) {
    const numeros = todosEquipos
      .filter(e => e.codigo_interno?.toUpperCase().startsWith(`${internalPrefix}-`))
      .map(e => parseInt(e.codigo_interno?.split('-').pop() || '0', 10))
      .filter(n => !isNaN(n))
    if (numeros.length > 0) {
      nuevoNumero = Math.max(...numeros) + 1
    }
  }

  const codigoInterno = `${internalPrefix}-${nuevoNumero.toString().padStart(3, '0')}`

  // Helper to format date DD-MM-YY
  const today = new Date()
  const dd = String(today.getDate()).padStart(2, '0')
  const mm = String(today.getMonth() + 1).padStart(2, '0')
  const yy = String(today.getFullYear()).slice(-2)
  const dateStr = `${dd}-${mm}-${yy}`

  // 2. Upload files using adminSupabase to bypass RLS
  async function uploadFile(file: File | null, prefix: 'FOTO' | 'CERTIFICADO', index: number): Promise<string | null> {
    if (!file || file.size === 0) return null
    const ext = file.name.split('.').pop()
    const consecutivo = String(index).padStart(3, '0')
    const fileName = `${prefix}-${codigoInterno}-${dateStr}-${consecutivo}.${ext}`
    
    const { data, error } = await adminSupabase.storage
      .from('archivos_equipos')
      .upload(fileName, file)
      
    if (error) {
      console.error('Error uploading file:', error)
      return null
    }
    
    const { data: publicUrlData } = adminSupabase.storage
      .from('archivos_equipos')
      .getPublicUrl(fileName)
      
    return publicUrlData.publicUrl
  }

  const fotosUrl: string[] = []
  for (let i = 0; i < 5; i++) {
    const file = formData.get(`foto_${i}`) as File | null
    const url = await uploadFile(file, 'FOTO', i + 1)
    if (url) fotosUrl.push(url)
  }

  const certCalibracionUrl = await uploadFile(formData.get('certificado_calibracion') as File | null, 'CERTIFICADO', 1)
  const certCalidadUrl = await uploadFile(formData.get('certificado_calidad') as File | null, 'CERTIFICADO', 2)

  // 3. Extract strings from FormData
  const nombre = formData.get('nombre') as string
  const marca = formData.get('marca') as string | null
  const modelo = formData.get('modelo') as string | null
  const equipo_matrix = formData.get('equipo_matrix') as string | null
  const caracteristicas = formData.get('caracteristicas') as string | null
  const proveedor_compra = formData.get('proveedor_compra') as string | null
  const proveedor_calibracion = formData.get('proveedor_calibracion') as string | null
  const estado_calibracion = formData.get('estado_calibracion') as string
  const ultima_calibracion = formData.get('ultima_calibracion') as string | null
  const frecuencia_meses = parseInt(formData.get('frecuencia_meses') as string) || 12

  let proxima = null
  if (ultima_calibracion && frecuencia_meses) {
    proxima = calcularProximaCalibracion(ultima_calibracion, frecuencia_meses)
  }

  let estadoFinal = estado_calibracion || 'calibrado'
  if (proxima && new Date(proxima) < new Date() && !['mantenimiento', 'no_calibrado', 'no_requiere', 'dar_de_baja'].includes(estadoFinal)) {
    estadoFinal = 'vencido'
  }

  let codigoCalibracion: string | null = null
  if (estadoFinal === 'calibrado' || estadoFinal === 'vencido') {
    const existingCalibCodes = (todosEquipos || [])
      .map(e => e.codigo_calibracion)
      .filter((c): c is string => Boolean(c))
    const nextCalSeq = getNextCalibrationSeq(existingCalibCodes, assetCategory)
    const refDate = ultima_calibracion ? new Date(`${ultima_calibracion}T12:00:00`) : new Date()
    codigoCalibracion = generateCalibrationCode(assetCategory, nextCalSeq, refDate)
  }

  const payload = {
    codigo_interno: codigoInterno,
    codigo_calibracion: codigoCalibracion,
    nombre,
    tipo,
    marca,
    modelo,
    equipo_matrix,
    caracteristicas,
    fotos: fotosUrl,
    estado_calibracion: estadoFinal,
    ultima_calibracion: estadoFinal === 'no_calibrado' ? null : (ultima_calibracion || null),
    frecuencia_meses,
    proxima_calibracion: estadoFinal === 'no_calibrado' ? null : proxima,
    proveedor_compra: proveedor_compra || null,
    proveedor_calibracion: proveedor_calibracion || null,
    certificado_calibracion: certCalibracionUrl,
    certificado_calidad: certCalidadUrl,
    fecha_ingreso: new Date().toISOString().split('T')[0]
  }

  const { error } = await adminSupabase.from('equipos').insert(payload)

  if (error) {
    console.error('Error al crear equipo:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/calibracion')
  revalidatePath('/')
  return { success: true }
}

export async function actualizarEquipo(id: string, formData: FormData) {
  const userSupabase = await createClient()
  const adminSupabase = createAdminClient()

  // Need to get the existing codigo_interno & codigo_calibracion to reuse/assign
  const { data: existing } = await adminSupabase
    .from('equipos')
    .select('codigo_interno, codigo_calibracion, tipo, ultima_calibracion, fotos, certificado_calibracion, certificado_calidad')
    .eq('id', id)
    .single()
  const codigoInterno = existing?.codigo_interno || `EQ-UNK`

  // Helper to format date DD-MM-YY
  const today = new Date()
  const dd = String(today.getDate()).padStart(2, '0')
  const mm = String(today.getMonth() + 1).padStart(2, '0')
  const yy = String(today.getFullYear()).slice(-2)
  const dateStr = `${dd}-${mm}-${yy}`

  // Upload helper using admin client
  async function uploadFile(file: File | null, prefix: 'FOTO' | 'CERTIFICADO', index: number, existingUrl: string | null): Promise<string | null> {
    if (!file || file.size === 0) return existingUrl
    const ext = file.name.split('.').pop()
    const consecutivo = String(index).padStart(3, '0')
    const fileName = `${prefix}-${codigoInterno}-${dateStr}-${consecutivo}.${ext}`
    
    const { data, error } = await adminSupabase.storage
      .from('archivos_equipos')
      .upload(fileName, file, { upsert: true })
      
    if (error) {
      console.error('Error uploading file:', error)
      return existingUrl
    }
    
    const { data: publicUrlData } = adminSupabase.storage
      .from('archivos_equipos')
      .getPublicUrl(fileName)
      
    return publicUrlData.publicUrl
  }

  // To preserve old photos we need to track them. 
  // Let's assume formData sends 'existing_foto_url_X' for photos that weren't deleted
  const fotosUrl: string[] = []
  let newFileIndex = 1
  for (let i = 0; i < 5; i++) {
    const file = formData.get(`foto_${i}`) as File | null
    const existingUrl = formData.get(`existing_foto_url_${i}`) as string | null
    if (file && file.size > 0) {
      const url = await uploadFile(file, 'FOTO', newFileIndex, null)
      if (url) fotosUrl.push(url)
      newFileIndex++
    } else if (existingUrl) {
      fotosUrl.push(existingUrl)
    }
  }

  const existingCertCal = formData.get('existing_cert_calibracion') as string | null
  const certCalibracionUrl = await uploadFile(formData.get('certificado_calibracion') as File | null, 'CERTIFICADO', 1, existingCertCal)

  const existingCertCalidad = formData.get('existing_cert_calidad') as string | null
  const certCalidadUrl = await uploadFile(formData.get('certificado_calidad') as File | null, 'CERTIFICADO', 2, existingCertCalidad)
  const nombre = formData.get('nombre') as string | null
  const tipo = formData.get('tipo') as string | null
  const marca = formData.get('marca') as string | null
  const modelo = formData.get('modelo') as string | null
  const equipo_matrix = formData.get('equipo_matrix') as string | null
  const caracteristicas = formData.get('caracteristicas') as string | null
  const proveedor_compra = formData.get('proveedor_compra') as string | null
  const proveedor_calibracion = formData.get('proveedor_calibracion') as string | null
  const estado_calibracion = formData.get('estado_calibracion') as string
  const ultima_calibracion = formData.get('ultima_calibracion') as string | null
  const frecuencia_meses = parseInt(formData.get('frecuencia_meses') as string) || 12

  let proxima = null
  if (ultima_calibracion && frecuencia_meses) {
    proxima = calcularProximaCalibracion(ultima_calibracion, frecuencia_meses)
  }

  let estadoFinal = estado_calibracion || 'calibrado'
  if (proxima && new Date(proxima) < new Date() && !['mantenimiento', 'no_calibrado', 'no_requiere', 'dar_de_baja'].includes(estadoFinal)) {
    estadoFinal = 'vencido'
  }

  const payload: any = {
    estado_calibracion: estadoFinal,
    ultima_calibracion: estadoFinal === 'no_calibrado' ? null : (ultima_calibracion || null),
    frecuencia_meses,
    proxima_calibracion: estadoFinal === 'no_calibrado' ? null : proxima,
    proveedor_compra: proveedor_compra || null,
    proveedor_calibracion: proveedor_calibracion || null,
    certificado_calibracion: certCalibracionUrl,
    certificado_calidad: certCalidadUrl
  }

  const effectiveTipo = tipo || existing?.tipo || 'Equipo'
  const assetCategory = resolveCalibrationAssetCategory(effectiveTipo)
  const needsNewCalCode =
    estadoFinal === 'calibrado' &&
    (!existing?.codigo_calibracion ||
      !validateCalibrationCode(existing.codigo_calibracion) ||
      (ultima_calibracion && ultima_calibracion !== existing.ultima_calibracion))

  if (needsNewCalCode) {
    const { data: calCodesRows } = await adminSupabase
      .from('equipos')
      .select('codigo_calibracion')
    const existingCalibCodes = (calCodesRows || [])
      .map(e => e.codigo_calibracion)
      .filter((c): c is string => Boolean(c))
    const nextCalSeq = getNextCalibrationSeq(existingCalibCodes, assetCategory)
    const refDate = ultima_calibracion ? new Date(`${ultima_calibracion}T12:00:00`) : new Date()
    payload.codigo_calibracion = generateCalibrationCode(assetCategory, nextCalSeq, refDate)
  }

  if (nombre) payload.nombre = nombre
  if (tipo) payload.tipo = tipo
  if (marca) payload.marca = marca
  if (modelo) payload.modelo = modelo
  if (equipo_matrix) payload.equipo_matrix = equipo_matrix
  if (caracteristicas) payload.caracteristicas = caracteristicas
  if (fotosUrl.length > 0) payload.fotos = fotosUrl

  const { error } = await adminSupabase.from('equipos').update(payload).eq('id', id)

  if (error) {
    console.error('Error al actualizar equipo:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/calibracion')
  revalidatePath('/microbiologia')
  revalidatePath('/')
  return { success: true }
}

export async function eliminarEquipo(id: string) {
  const adminSupabase = createAdminClient()
  const { error } = await adminSupabase
    .from('equipos')
    .delete()
    .eq('id', id)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath('/calibracion')
  revalidatePath('/')
  return { success: true }
}

export async function getProveedores(): Promise<ProveedorCalibracion[]> {
  const adminSupabase = createAdminClient() // Use admin key to ensure read works
  const { data, error } = await adminSupabase
    .from('proveedores_calibracion')
    .select('*')
    .order('nombre', { ascending: true })

  if (error) {
    console.error('Error fetching proveedores:', error)
    return []
  }
  return data as ProveedorCalibracion[]
}

export async function crearProveedor(data: Partial<ProveedorCalibracion>) {
  const adminSupabase = createAdminClient()
  const { error } = await adminSupabase
    .from('proveedores_calibracion')
    .insert({
      nombre: data.nombre,
      nit_o_registro: data.nit_o_registro || null,
      contacto: data.contacto || null,
      telefono: data.telefono || null,
      email: data.email || null
    })

  if (error) {
    console.error('Error al crear proveedor:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/calibracion')
  return { success: true }
}

// Check if user is admin or director
async function checkAdminOrDirector(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  
  const { data: profile } = await supabase
    .from('usuarios')
    .select('rol')
    .eq('id', user.id)
    .single()
    
  return { isAuthorized: profile?.rol === 'admin' || profile?.rol === 'director', userId: user.id }
}

export async function eliminarProveedor(id: string, motivo: string) {
  const userSupabase = await createClient()
  const adminSupabase = createAdminClient()

  // 1. Validar autorización usando la sesión del usuario
  const authCheck = await checkAdminOrDirector(userSupabase)
  if (!authCheck?.isAuthorized) {
    return { success: false, error: 'No autorizado. Solo el Administrador o Director pueden eliminar proveedores.' }
  }

  // 2. Obtener datos antes de eliminar usando admin client
  const { data: proveedor } = await adminSupabase.from('proveedores_calibracion').select('*').eq('id', id).single()
  if (!proveedor) return { success: false, error: 'Proveedor no encontrado' }

  // 3. Registrar en auditoría usando admin client
  const { error: auditError } = await adminSupabase.from('auditoria_eliminaciones').insert({
    tabla_afectada: 'proveedores_calibracion',
    registro_id: id,
    datos_eliminados: proveedor,
    eliminado_por: authCheck.userId,
    motivo: motivo
  })

  if (auditError) {
    console.error('Error al registrar auditoría:', auditError)
    return { success: false, error: 'Error al registrar auditoría: ' + auditError.message }
  }

  // 4. Eliminar usando admin client
  const { error } = await adminSupabase
    .from('proveedores_calibracion')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error al eliminar proveedor:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/calibracion')
  return { success: true }
}


export async function getStorageUsage() {
  const supabase = await createClient()
  
  let totalSize = 0
  let offset = 0
  const limit = 1000
  
  try {
    while (true) {
      const { data, error } = await supabase.storage
        .from('archivos_equipos')
        .list('', { limit, offset })
        
      if (error || !data || data.length === 0) break
      
      for (const file of data) {
        if (file.metadata && file.metadata.size) {
          totalSize += file.metadata.size
        }
      }
      
      if (data.length < limit) break
      offset += limit
    }
    
    // Convert to MB
    const totalMb = totalSize / (1024 * 1024)
    return { success: true, sizeMb: totalMb }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}
