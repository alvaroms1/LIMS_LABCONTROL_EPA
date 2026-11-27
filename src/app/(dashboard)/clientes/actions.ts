'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export interface Cliente {
  id: string
  nombre_empresa: string
  nit: string
  direccion: string | null
  email: string | null
  telefono: string | null
  contacto: string | null
  created_at: string
}

export async function getClientes(): Promise<Cliente[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('clientes')
    .select('*')
    .order('nombre_empresa', { ascending: true })

  if (error) {
    console.error('Error al obtener clientes:', error)
    return []
  }

  return data as Cliente[]
}

export async function createCliente(datos: Partial<Cliente>) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('clientes')
    .insert([{
      nombre_empresa: datos.nombre_empresa,
      nit: datos.nit,
      direccion: datos.direccion,
      email: datos.email,
      telefono: datos.telefono,
      contacto: datos.contacto
    }])

  if (error) {
    console.error('Error al crear cliente:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/clientes')
  return { success: true }
}

export async function deleteCliente(id: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('clientes')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error al eliminar cliente:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/clientes')
  return { success: true }
}
