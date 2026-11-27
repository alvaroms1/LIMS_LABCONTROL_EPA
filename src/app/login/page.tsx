import LoginForm from './LoginForm'
import Link from 'next/link'
import { getBrandingConfig } from '@/utils/brandingServer'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>
}) {
  const params = await searchParams
  const branding = await getBrandingConfig()
  const showSuccessBanner = params?.success === 'password_updated' || Boolean(params?.success)
  const hasLoginBg = Boolean(branding.login_bg_url)

  return (
    <div
      className="relative flex min-h-screen bg-surface items-center justify-center p-4"
      style={
        hasLoginBg
          ? {
              backgroundImage: `url(${branding.login_bg_url})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : { background: 'var(--gradient-bg)' }
      }
    >
      {hasLoginBg && (
        <div
          aria-hidden
          className="fixed inset-0 bg-slate-950 pointer-events-none"
          style={{ opacity: Math.max(0.25, 1 - branding.bg_overlay_opacity / 100 + 0.15) }}
        />
      )}

      <div className="relative z-10 w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-primary px-6 py-8 text-center">
          <div className="flex justify-center mb-4">
            <div className="bg-white p-2.5 rounded-xl shadow-md inline-flex items-center justify-center max-w-[200px]">
              <img
                src={branding.logo_url || '/logo-epa.png'}
                alt={branding.company_name || 'Logo'}
                className="max-h-20 w-auto object-contain"
              />
            </div>
          </div>
          <h1 className="text-headline-md text-on-primary font-bold">{branding.app_name}</h1>
          <p className="text-on-primary/90 text-body-sm mt-1.5 font-medium">
            {branding.company_name}
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {showSuccessBanner && (
            <div
              id="login-success-banner"
              className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 p-3.5 rounded-md text-body-sm flex items-center gap-2.5"
            >
              <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400">check_circle</span>
              <span>¡Contraseña actualizada exitosamente! Inicia sesión con tus nuevas credenciales.</span>
            </div>
          )}

          {params?.error && (
            <div
              id="login-error-banner"
              className="bg-error-container text-on-error-container p-3 rounded-md text-body-sm flex items-center gap-2"
            >
              <span className="material-symbols-outlined">error</span>
              <span>
                {params.error === 'true'
                  ? 'Credenciales incorrectas. Inténtalo de nuevo.'
                  : decodeURIComponent(params.error)}
              </span>
            </div>
          )}

          <LoginForm />

          <div className="text-center pt-2">
            <Link href="/registro" className="text-body-md text-primary hover:underline">
              ¿No tienes cuenta? Regístrate aquí
            </Link>
          </div>

          <div className="text-center mt-6 pt-6 border-t border-surface-container">
            <p className="text-body-sm text-on-surface-variant">
              {branding.login_notice ||
                'Sistema restringido a personal autorizado: Administradores, Coordinadores, Analistas y Supervisores.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
