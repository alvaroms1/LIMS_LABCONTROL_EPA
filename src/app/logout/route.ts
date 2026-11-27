import { createClient } from '@/utils/supabase/server'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { registrarSalidaSesion } from '@/utils/sessionLogger'

export async function GET(request: Request) {
  const supabase = await createClient()
  try {
    const cookieStore = await cookies()
    const sesionId = cookieStore.get('lims_session_id')?.value
    if (sesionId) {
      await registrarSalidaSesion(sesionId)
      cookieStore.delete('lims_session_id')
    }
  } catch (err) {
    console.error('Error cerrando sesión en /logout:', err)
  }

  await supabase.auth.signOut()
  return NextResponse.redirect(new URL('/login', request.url))
}
