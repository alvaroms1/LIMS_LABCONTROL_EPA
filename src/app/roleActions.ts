'use server'

import { cookies } from 'next/headers'
import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export async function toggleDirectorSimulation() {
  const cookieStore = await cookies()
  cookieStore.delete('simulating_director')
  revalidatePath('/', 'layout')
  return { success: false, message: 'La simulación de roles ha sido desactivada en el sistema para garantizar la trazabilidad real (ISO/IEC 17025).' }
}
