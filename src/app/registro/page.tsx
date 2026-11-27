'use client'

import { use, useState } from 'react'
import { register } from '../login/actions'
import Link from 'next/link'
import { useBranding } from '@/contexts/BrandingContext'
import PasswordRequirementsIndicator, {
  evaluatePasswordRequirements,
} from '@/components/PasswordRequirementsIndicator'

export default function RegistroPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>
}) {
  const params = use(searchParams)
  const { branding } = useBranding()
  const hasLoginBg = Boolean(branding.login_bg_url)
  const errorMessage =
    params?.error === 'true'
      ? 'Hubo un problema con tu registro.'
      : params?.error
        ? decodeURIComponent(params.error)
        : null

  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [clientError, setClientError] = useState<string | null>(null)

  const { allMet } = evaluatePasswordRequirements(password)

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
        
        <div className="bg-primary px-6 py-6 text-center">
          <div className="flex justify-center mb-4">
            <div className="bg-white p-2 rounded-xl shadow-md inline-flex items-center justify-center max-w-[190px]">
              <img
                src={branding.logo_url || '/logo-epa.png'}
                alt={branding.company_name || 'Logo'}
                className="max-h-16 w-auto object-contain"
              />
            </div>
          </div>
          <h1 className="text-headline-sm text-on-primary font-bold">Solicitud de Acceso</h1>
          <p className="text-on-primary/90 text-xs mt-1 font-medium">{branding.app_name}</p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {(clientError || errorMessage) && (
            <div
              id="registro-error-banner"
              className="bg-error-container text-on-error-container p-3 rounded-md text-body-sm flex items-center gap-2"
            >
              <span className="material-symbols-outlined">error</span>
              <span>{clientError || errorMessage}</span>
            </div>
          )}

          {params?.success === 'check_email' ? (
            <div className="bg-primary-container text-on-primary-container p-4 rounded-md text-body-md text-center space-y-2">
              <span className="material-symbols-outlined text-3xl">mark_email_read</span>
              <p>Revisa tu correo para verificar tu cuenta.</p>
              <p className="text-body-sm font-medium">Una vez verificado, un administrador deberá autorizar tu acceso al LIMS.</p>
              <Link href="/login" className="block mt-4 w-full bg-primary text-on-primary py-2 rounded-full font-bold text-label-lg">
                Ir al Login
              </Link>
            </div>
          ) : (
            <form id="form-registro" action={register} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-label-sm text-on-surface-variant font-medium uppercase" htmlFor="nombre_completo">
                  Nombre Completo
                </label>
                <div className="relative flex items-center">
                  <input
                    id="nombre_completo"
                    name="nombre_completo"
                    type="text"
                    required
                    className="w-full bg-surface-container-lowest border border-outline-variant rounded-md px-4 py-3 text-body-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
                    placeholder="Juan Pérez"
                  />
                  <span className="material-symbols-outlined absolute right-3 text-on-surface-variant pointer-events-none">badge</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-label-sm text-on-surface-variant font-medium uppercase" htmlFor="email">
                  Correo Electrónico
                </label>
                <div className="relative flex items-center">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    className="w-full bg-surface-container-lowest border border-outline-variant rounded-md px-4 py-3 text-body-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
                    placeholder="analista@laboratorio.com"
                  />
                  <span className="material-symbols-outlined absolute right-3 text-on-surface-variant pointer-events-none">mail</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-label-sm text-on-surface-variant font-medium uppercase" htmlFor="password">
                  Contraseña
                </label>
                <div className="relative flex items-center">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      if (clientError) setClientError(null)
                    }}
                    className="w-full bg-surface-container-lowest border border-outline-variant rounded-md pl-4 pr-11 py-3 text-body-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
                    placeholder="••••••••"
                    autoComplete="new-password"
                  />
                  <button
                    id="btn-toggle-password-registro"
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 text-on-surface-variant hover:text-on-surface focus:outline-none flex items-center justify-center"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    <span className="material-symbols-outlined">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>

                <PasswordRequirementsIndicator
                  password={password}
                  idPrefix="registro-pwd-req"
                />
              </div>

              <div className="pt-2">
                <button
                  id="btn-solicitar-acceso"
                  type="submit"
                  onClick={(e) => {
                    if (!allMet) {
                      e.preventDefault()
                      setClientError(
                        'La contraseña debe cumplir todos los requisitos indicados antes de solicitar acceso.'
                      )
                      return
                    }
                    if (!window.confirm('¿Desea solicitar el registro con estos datos?')) {
                      e.preventDefault()
                      return
                    }
                  }}
                  className="w-full bg-primary text-on-primary py-3.5 rounded-full font-bold text-body-lg shadow-md hover:shadow-lg hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  Solicitar Acceso
                  <span className="material-symbols-outlined">person_add</span>
                </button>
              </div>
              
              <div className="text-center pt-2">
                <Link
                  id="link-volver-login-registro"
                  href="/login"
                  onClick={(e) => {
                    if (!window.confirm('¿Estás seguro de que deseas salir? Se perderán los datos no guardados.')) {
                      e.preventDefault()
                      return
                    }
                  }}
                  className="text-body-md text-primary hover:underline"
                >
                  ¿Ya tienes cuenta? Inicia sesión aquí
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
