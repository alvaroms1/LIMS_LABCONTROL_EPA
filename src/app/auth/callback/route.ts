import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { type EmailOtpType } from '@supabase/supabase-js'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const token_hash = searchParams.get('token_hash')
  const type = (searchParams.get('type') as EmailOtpType | null) || 'recovery'
  const next = searchParams.get('next') || '/actualizar-password'
  const safeNext = next.startsWith('/') ? next : '/actualizar-password'
  const error = searchParams.get('error')
  const error_description = searchParams.get('error_description')

  if (error) {
    const friendlyError =
      error_description?.includes('expired') || error === 'access_denied'
        ? 'El enlace de recuperación ha expirado o ya fue utilizado. Solicita uno nuevo.'
        : error_description || error
    return NextResponse.redirect(`${origin}/recuperar-password?error=${encodeURIComponent(friendlyError)}`)
  }

  const supabase = await createClient()

  if (code) {
    const { error: sessionError } = await supabase.auth.exchangeCodeForSession(code)

    if (!sessionError) {
      return NextResponse.redirect(`${origin}${safeNext}`)
    } else {
      return NextResponse.redirect(
        `${origin}/recuperar-password?error=${encodeURIComponent('El enlace de recuperación ha expirado o ya fue utilizado. Solicita uno nuevo.')}`
      )
    }
  }

  if (token_hash) {
    const { error: otpError } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    })

    if (!otpError) {
      return NextResponse.redirect(`${origin}${safeNext}`)
    } else {
      return NextResponse.redirect(
        `${origin}/recuperar-password?error=${encodeURIComponent('El enlace de recuperación ha expirado o no es válido. Solicita uno nuevo.')}`
      )
    }
  }

  return NextResponse.redirect(`${origin}/login`)
}
