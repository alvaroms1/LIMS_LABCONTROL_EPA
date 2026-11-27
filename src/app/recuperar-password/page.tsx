'use client'

import { use } from 'react'
import { resetPassword } from '../login/actions'
import Link from 'next/link'

export default function RecuperarPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>
}) {
  const params = use(searchParams)
  const errorMessage =
    params?.error === 'true'
      ? 'Error al enviar el correo. Verifica e intenta de nuevo.'
      : params?.error
        ? decodeURIComponent(params.error)
        : null

  return (
    <div className="flex min-h-screen bg-surface items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl overflow-hidden">
        
        <div className="bg-secondary px-6 py-6 text-center relative">
          <Link
            id="btn-volver-login"
            href="/login"
            onClick={(e) => {
              if (!window.confirm("¿Estás seguro de que deseas salir? Se perderán los datos no guardados.")) {
                e.preventDefault()
              }
            }}
            className="absolute left-4 top-6 text-on-secondary hover:opacity-80 transition-opacity"
            title="Volver al inicio de sesión"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </Link>
          <div className="flex justify-center mb-3 text-on-secondary">
            <span className="material-symbols-outlined text-4xl">key</span>
          </div>
          <h1 className="text-headline-sm text-on-secondary font-bold">Recuperar Contraseña</h1>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {errorMessage && (
            <div
              id="recuperar-error-banner"
              className="bg-error-container text-on-error-container p-3 rounded-md text-body-sm flex items-center gap-2"
            >
              <span className="material-symbols-outlined">error</span>
              <span>{errorMessage}</span>
            </div>
          )}

          {params?.success ? (
            <div
              id="recuperar-success-banner"
              className="bg-primary-container text-on-primary-container p-4 rounded-md text-body-md text-center space-y-3"
            >
              <span className="material-symbols-outlined text-3xl">mark_email_read</span>
              <p>Hemos enviado un enlace de recuperación a tu correo electrónico.</p>
              <p className="text-body-sm font-medium">Revisa tu bandeja de entrada y sigue las instrucciones.</p>
              <div className="pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 w-full bg-secondary text-on-secondary py-2.5 px-4 rounded-full font-bold text-label-lg hover:opacity-90 transition-all"
                >
                  <span className="material-symbols-outlined text-sm">arrow_back</span>
                  Volver al Login
                </Link>
              </div>
            </div>
          ) : (
            <form id="form-recuperar-password" action={resetPassword} className="space-y-5">
              <p className="text-body-md text-on-surface-variant text-center">
                Ingresa el correo electrónico asociado a tu cuenta y te enviaremos instrucciones para restablecer tu contraseña.
              </p>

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
                    className="w-full bg-surface-container-lowest border border-outline-variant rounded-md px-4 py-3 text-body-lg focus:ring-2 focus:ring-secondary focus:border-transparent outline-none transition-all"
                    placeholder="analista@laboratorio.com"
                  />
                  <span className="material-symbols-outlined absolute right-3 text-on-surface-variant pointer-events-none">mail</span>
                </div>
              </div>

              <div className="pt-4 space-y-3">
                <button
                  id="btn-enviar-enlace"
                  type="submit"
                  onClick={(e) => {
                    if (!window.confirm('¿Desea solicitar el enlace de recuperación de contraseña para este correo?')) {
                      e.preventDefault()
                    }
                  }}
                  className="w-full bg-secondary text-on-secondary py-3.5 rounded-full font-bold text-body-lg shadow-md hover:shadow-lg hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  Enviar Enlace
                  <span className="material-symbols-outlined">send</span>
                </button>

                <div className="text-center pt-1">
                  <Link
                    href="/login"
                    onClick={(e) => {
                      if (!window.confirm('¿Estás seguro de que deseas salir? Se perderán los datos no guardados.')) {
                        e.preventDefault()
                      }
                    }}
                    className="text-body-sm text-secondary hover:underline inline-flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-xs">arrow_back</span>
                    Cancelar y regresar al inicio de sesión
                  </Link>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
