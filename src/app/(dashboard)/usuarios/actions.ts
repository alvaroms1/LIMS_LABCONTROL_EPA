'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

// Note: In a real production app, you might want to use the Supabase Service Role Key 
// to bypass RLS if you didn't grant UPDATE permissions to authenticated users on the `usuarios` table.
// Since we granted ALL access to authenticated users on public.usuarios in the migration (for demo),
// the standard client will work.

async function checkAdmin(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false
  
  const { data: profile } = await supabase
    .from('usuarios')
    .select('rol')
    .eq('id', user.id)
    .single()
    
  return profile?.rol === 'admin'
}

export async function authorizeUser(userId: string) {
  const supabase = await createClient()

  const isAdmin = await checkAdmin(supabase)
  if (!isAdmin) {
    return { success: false, error: 'No autorizado. Solo el Administrador puede realizar esta acción.' }
  }

  const { error } = await supabase
    .from('usuarios')
    .update({ estado: 'autorizado' })
    .eq('id', userId)

  if (error) {
    console.error('Error authorising user:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/usuarios')
  return { success: true }
}

export async function updateRole(userId: string, newRole: string) {
  const supabase = await createClient()

  const isAdmin = await checkAdmin(supabase)
  if (!isAdmin) {
    return { success: false, error: 'No autorizado. Solo el Administrador puede realizar esta acción.' }
  }

  const { error } = await supabase
    .from('usuarios')
    .update({ rol: newRole })
    .eq('id', userId)

  if (error) {
    console.error('Error updating role:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/usuarios')
  return { success: true }
}

export async function suspendUser(userId: string) {
  const supabase = await createClient()

  const isAdmin = await checkAdmin(supabase)
  if (!isAdmin) {
    return { success: false, error: 'No autorizado. Solo el Administrador puede realizar esta acción.' }
  }

  const { error } = await supabase
    .from('usuarios')
    .update({ estado: 'suspendido' })
    .eq('id', userId)

  if (error) {
    console.error('Error suspending user:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/usuarios')
  return { success: true }
}

export async function deleteUser(userId: string, motivo: string) {
  const supabase = await createClient()

  const isAdmin = await checkAdmin(supabase)
  if (!isAdmin) {
    return { success: false, error: 'No autorizado. Solo el Administrador puede realizar esta acción.' }
  }

  // 1. Obtener los datos del usuario antes de eliminarlo
  const { data: userDataToLog } = await supabase.from('usuarios').select('*').eq('id', userId).single()
  
  // 2. Obtener el ID del administrador que está eliminando
  const { data: { user: adminUser } } = await supabase.auth.getUser()

  // 3. Registrar en auditoría
  if (userDataToLog && adminUser) {
    const { error: auditError } = await supabase.from('auditoria_eliminaciones').insert({
      tabla_afectada: 'usuarios',
      registro_id: userId,
      datos_eliminados: userDataToLog,
      eliminado_por: adminUser.id,
      motivo: motivo
    })

    if (auditError) {
      console.error('Error al registrar auditoría de usuario:', auditError)
      return { success: false, error: 'Error al registrar auditoría: ' + auditError.message }
    }
  }

  // Initialize administrative client using service role key
  const { createClient: createSupabaseClient } = await import('@supabase/supabase-js')
  const adminClient = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )

  const { error } = await adminClient.auth.admin.deleteUser(userId)

  if (error) {
    console.error('Error deleting user:', error)
    return { success: false, error: error.message }
  }

  revalidatePath('/usuarios')
  return { success: true }
}
