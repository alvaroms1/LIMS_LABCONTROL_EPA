import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const isAuthRoute = request.nextUrl.pathname.startsWith('/login') ||
                      request.nextUrl.pathname.startsWith('/registro') ||
                      request.nextUrl.pathname.startsWith('/recuperar-password') ||
                      request.nextUrl.pathname.startsWith('/auth/callback')

  const isUpdatePasswordRoute = request.nextUrl.pathname.startsWith('/actualizar-password')
  const isPendingRoute = request.nextUrl.pathname.startsWith('/pendiente')

  // Intercept authentication codes (e.g. from password recovery emails)
  if (request.nextUrl.searchParams.has('code') && !request.nextUrl.pathname.startsWith('/auth/callback')) {
    const authUrl = request.nextUrl.clone()
    authUrl.pathname = '/auth/callback'
    return NextResponse.redirect(authUrl)
  }

  // Not logged in and not accessing public auth or password reset route
  if (!user && !isAuthRoute && !isUpdatePasswordRoute) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // Logged in but accessing public login/register routes (exclude /actualizar-password and /auth/callback)
  if (user && isAuthRoute && !request.nextUrl.pathname.startsWith('/auth/callback')) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  // If logged in, check user role state in database to ensure they are authorized
  if (user) {
    if (!isAuthRoute && !isUpdatePasswordRoute) {
      const limsSessionId = request.cookies.get('lims_session_id')?.value
      if (limsSessionId) {
        const { data: sesionRecord } = await supabase
          .from('auditoria_resultados')
          .select('detalles')
          .eq('id_monitoreo', 'SES-' + limsSessionId.slice(0, 8))
          .eq('usuario_id', user.id)
          .maybeSingle()

        if (sesionRecord && sesionRecord.detalles?.estado !== 'activa') {
          await supabase.auth.signOut()
          const redirectUrl = new URL(
            '/login?error=Sesión+finalizada:+Se+inició+sesión+en+otro+computador+o+fue+cerrada+por+Seguridad+(Política+de+Sesión+Única)',
            request.url
          )
          const redirectResponse = NextResponse.redirect(redirectUrl)
          supabaseResponse.cookies.getAll().forEach((cookie) => {
            redirectResponse.cookies.set(cookie)
          })
          redirectResponse.cookies.delete('lims_session_id')
          return redirectResponse
        }
      }
    }

    // We fetch the profile from public.usuarios to check the 'estado'
    const { data: profile } = await supabase
      .from('usuarios')
      .select('estado, rol')
      .eq('id', user.id)
      .single()

    if (profile) {
      if (profile.estado === 'pendiente' && !isPendingRoute && !isUpdatePasswordRoute) {
        const url = request.nextUrl.clone()
        url.pathname = '/pendiente'
        return NextResponse.redirect(url)
      }

      if (profile.estado === 'autorizado' && isPendingRoute) {
        const url = request.nextUrl.clone()
        url.pathname = '/'
        return NextResponse.redirect(url)
      }
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
