'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { cookies, headers } from 'next/headers'
import { registrarIngresoSesion, registrarSalidaSesion } from '@/utils/sessionLogger'

function sanitizeEmail(raw: FormDataEntryValue | null): string {
  if (!raw || typeof raw !== 'string') return ''
  return raw.trim().toLowerCase()
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function validatePasswordPolicy(password: string): { valid: boolean; error?: string } {
  if (!password || password.length < 8) {
    return { valid: false, error: 'La contraseña debe tener al menos 8 caracteres.' }
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, error: 'La contraseña debe incluir al menos una letra mayúscula (A-Z).' }
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, error: 'La contraseña debe incluir al menos un número (0-9).' }
  }
  if (!/[^A-Za-z0-9\s]/.test(password)) {
    return { valid: false, error: 'La contraseña debe incluir al menos un carácter especial (ej. !@#$%&*...).' }
  }
  return { valid: true }
}

function translateAuthError(message: string): string {
  const msg = (message || '').toLowerCase()
  if (msg.includes('invalid login credentials')) {
    return 'Credenciales incorrectas. Verifica tu correo y contraseña.'
  }
  if (msg.includes('email not confirmed')) {
    return 'Tu correo electrónico aún no ha sido confirmado. Revisa tu bandeja de entrada.'
  }
  if (msg.includes('rate limit') || msg.includes('too many requests') || msg.includes('security purposes')) {
    return 'Por seguridad, debes esperar unos segundos antes de solicitar otro correo de recuperación.'
  }
  if (msg.includes('new password should be different') || msg.includes('same_password')) {
    return 'La nueva contraseña debe ser diferente a la contraseña actual.'
  }
  if (msg.includes('password should be at least') || msg.includes('weak_password')) {
    return 'La contraseña debe tener al menos 8 caracteres, incluir una mayúscula, un número y un carácter especial.'
  }
  if (msg.includes('auth session missing') || msg.includes('session_not_found') || msg.includes('jwt expired')) {
    return 'La sesión de recuperación ha expirado o no es válida. Solicita un nuevo enlace.'
  }
  if (msg.includes('user already registered')) {
    return 'Este correo electrónico ya está registrado.'
  }
  if (msg.includes('fetch failed') || msg.includes('network')) {
    return 'Error de conexión con el servidor. Verifica tu conexión a internet.'
  }
  return message || 'Ocurrió un error inesperado de autenticación.'
}

async function resolveOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')
  }
  const headerList = await headers()
  const origin = headerList.get('origin')
  if (origin) return origin.replace(/\/$/, '')
  const host = headerList.get('x-forwarded-host') || headerList.get('host')
  const proto = headerList.get('x-forwarded-proto') || 'http'
  if (host) return `${proto}://${host}`
  return 'http://localhost:3000'
}

export async function login(formData: FormData) {
  const supabase = await createClient()

  const email = sanitizeEmail(formData.get('email'))
  const password = (formData.get('password') as string) || ''

  if (!email || !isValidEmail(email)) {
    return { success: false, error: 'Ingresa un correo electrónico válido.' }
  }
  if (!password) {
    return { success: false, error: 'Ingresa tu contraseña.' }
  }

  let authData
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      console.error('Login error:', error)
      return { success: false, error: translateAuthError(error.message) }
    }
    authData = data
  } catch (err: any) {
    console.error('Login exception:', err)
    return { success: false, error: translateAuthError(err?.message || 'fetch failed') }
  }

  // Registrar auditoría de ingreso de sesión (ISO/IEC 17025)
  try {
    if (authData?.user) {
      const { data: profile } = await supabase
        .from('usuarios')
        .select('nombre_completo, rol')
        .eq('id', authData.user.id)
        .single()

      const headerList = await headers()
      const userAgent = headerList.get('user-agent') || 'Navegador Web'
      const forwardedFor = headerList.get('x-forwarded-for') || '127.0.0.1'

      const sesionId = await registrarIngresoSesion({
        usuarioId: authData.user.id,
        usuarioNombre: profile?.nombre_completo || authData.user.email || 'Usuario',
        usuarioRol: profile?.rol || 'operador',
        email: authData.user.email,
        dispositivo: userAgent.slice(0, 100),
        ipAddress: forwardedFor.split(',')[0].trim()
      })

      const cookieStore = await cookies()
      cookieStore.set('lims_session_id', sesionId, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7 // 7 días
      })
    }
  } catch (logErr) {
    console.error('Error al registrar ingreso de sesión:', logErr)
  }

  revalidatePath('/', 'layout')
  return { success: true }
}

export async function register(formData: FormData) {
  const supabase = await createClient()

  const email = sanitizeEmail(formData.get('email'))
  const password = (formData.get('password') as string) || ''
  const nombreCompleto = ((formData.get('nombre_completo') as string) || '').trim()

  if (!email || !isValidEmail(email)) {
    redirect(`/registro?error=${encodeURIComponent('Ingresa un correo electrónico válido.')}`)
  }

  const passwordValidation = validatePasswordPolicy(password)
  if (!passwordValidation.valid) {
    redirect(`/registro?error=${encodeURIComponent(passwordValidation.error!)}`)
  }

  const { error, data: authData } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        nombre_completo: nombreCompleto,
        rol: 'supervisor',
      }
    }
  })

  if (error) {
    console.error('Register error:', error)
    redirect(`/registro?error=${encodeURIComponent(translateAuthError(error.message))}`)
  }

  if (authData.user && !authData.session) {
    redirect('/registro?success=check_email')
  }

  redirect('/pendiente')
}

export async function resetPassword(formData: FormData) {
  const supabase = await createClient()
  const email = sanitizeEmail(formData.get('email'))

  if (!email || !isValidEmail(email)) {
    redirect(`/recuperar-password?error=${encodeURIComponent('Por favor ingresa un correo electrónico válido.')}`)
  }

  try {
    const origin = await resolveOrigin()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback?next=/actualizar-password`,
    })

    if (error) {
      console.error('Reset password error:', error)
      redirect(`/recuperar-password?error=${encodeURIComponent(translateAuthError(error.message))}`)
    }
  } catch (err: any) {
    if (err?.message === 'NEXT_REDIRECT' || err?.digest?.startsWith?.('NEXT_REDIRECT')) {
      throw err
    }
    console.error('Reset password exception:', err)
    redirect(`/recuperar-password?error=${encodeURIComponent(translateAuthError(err?.message || 'fetch failed'))}`)
  }

  redirect('/recuperar-password?success=true')
}

export async function updatePassword(formData: FormData) {
  const supabase = await createClient()
  const password = (formData.get('password') as string) || ''

  const passwordValidation = validatePasswordPolicy(password)
  if (!passwordValidation.valid) {
    redirect(`/actualizar-password?error=${encodeURIComponent(passwordValidation.error!)}`)
  }

  try {
    const { error } = await supabase.auth.updateUser({
      password: password
    })

    if (error) {
      console.error('Update password error:', error)
      redirect(`/actualizar-password?error=${encodeURIComponent(translateAuthError(error.message))}`)
    }
  } catch (err: any) {
    if (err?.message === 'NEXT_REDIRECT' || err?.digest?.startsWith?.('NEXT_REDIRECT')) {
      throw err
    }
    console.error('Update password exception:', err)
    redirect(`/actualizar-password?error=${encodeURIComponent(translateAuthError(err?.message || 'fetch failed'))}`)
  }

  redirect('/?success=password_updated')
}

export async function signout() {
  const supabase = await createClient()
  try {
    const cookieStore = await cookies()
    const sesionId = cookieStore.get('lims_session_id')?.value
    if (sesionId) {
      await registrarSalidaSesion(sesionId)
      cookieStore.delete('lims_session_id')
    }
    await supabase.auth.signOut()
  } catch (error) {
    console.error('Error during signout:', error)
  }
  redirect('/login')
}
