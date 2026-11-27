'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

/**
 * Obtiene todos los ensayos del catálogo ordenados alfabéticamente.
 */
export async function getEnsayosCatalogo() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('ensayos_catalogo')
    .select('*')
    .order('nombre', { ascending: true })

  if (error) {
    console.error('Error al obtener catálogo de ensayos:', error)
    return []
  }

  return data || []
}

/**
 * Crea un nuevo ensayo en el catálogo. Protegido para Admin y Director.
 */
export async function crearEnsayo(datos: {
  nombre: string
  unidad: string
  limite_min: number | null
  limite_max: number | null
  metodo: string | null
}) {
  const supabase = await createClient()

  // Validación de Rol del lado del Servidor
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'No autenticado' }

  const { data: profile } = await supabase
    .from('usuarios')
    .select('rol')
    .eq('id', user.id)
    .single()

  if (profile?.rol !== 'admin' && profile?.rol !== 'director') {
    return { success: false, error: 'Acceso denegado. No tienes permisos.' }
  }

  const { data, error } = await supabase
    .from('ensayos_catalogo')
    .insert(datos)
    .select()
    .single()

  if (error) {
    console.error('Error al crear ensayo:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/gestion-ensayos')
  revalidatePath('/ensayos')
  return { success: true, data }
}

/**
 * Actualiza un ensayo existente. Protegido para Admin y Director.
 */
export async function actualizarEnsayo(
  id: string,
  datos: {
    nombre: string
    unidad: string
    limite_min: number | null
    limite_max: number | null
    metodo: string | null
  }
) {
  const supabase = await createClient()

  // Validación de Rol del lado del Servidor
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'No autenticado' }

  const { data: profile } = await supabase
    .from('usuarios')
    .select('rol')
    .eq('id', user.id)
    .single()

  if (profile?.rol !== 'admin' && profile?.rol !== 'director') {
    return { success: false, error: 'Acceso denegado. No tienes permisos.' }
  }

  const { error } = await supabase
    .from('ensayos_catalogo')
    .update(datos)
    .eq('id', id)

  if (error) {
    console.error('Error al actualizar ensayo:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/gestion-ensayos')
  revalidatePath('/ensayos')
  return { success: true }
}

/**
 * Elimina un ensayo del catálogo. Protegido para Admin y Director.
 */
export async function eliminarEnsayo(id: string) {
  const supabase = await createClient()

  // Validación de Rol del lado del Servidor
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'No autenticado' }

  const { data: profile } = await supabase
    .from('usuarios')
    .select('rol')
    .eq('id', user.id)
    .single()

  if (profile?.rol !== 'admin' && profile?.rol !== 'director') {
    return { success: false, error: 'Acceso denegado. No tienes permisos.' }
  }

  const { error } = await supabase
    .from('ensayos_catalogo')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error al eliminar ensayo:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/gestion-ensayos')
  revalidatePath('/ensayos')
  return { success: true }
}
