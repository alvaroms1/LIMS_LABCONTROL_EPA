'use client'

import { use, useState } from 'react'
import { updatePassword } from '../login/actions'
import Link from 'next/link'
import PasswordRequirementsIndicator, {
  evaluatePasswordRequirements,
} from '@/components/PasswordRequirementsIndicator'

export default function ActualizarPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = use(searchParams)
  const errorMessage =
    params?.error === 'true'
      ? 'Hubo un problema actualizando tu contraseña. Intenta de nuevo.'
      : params?.error
        ? decodeURIComponent(params.error)
        : null

  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [clientError, setClientError] = useState<string | null>(null)

  const { allMet } = evaluatePasswordRequirements(password)

  return (
    <div className="flex min-h-screen bg-surface items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl overflow-hidden">
        
        <div className="bg-primary px-6 py-6 text-center">
          <div className="flex justify-center mb-3 text-on-primary">
            <span className="material-symbols-outlined text-4xl">password</span>
          </div>
          <h1 className="text-headline-sm text-on-primary font-bold">Nueva Contraseña</h1>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {(clientError || errorMessage) && (
            <div
              id="actualizar-error-banner"
              className="bg-error-container text-on-error-container p-3 rounded-md text-body-sm flex items-center gap-2"
            >
              <span className="material-symbols-outlined">error</span>
              <span>{clientError || errorMessage}</span>
            </div>
          )}

          <form id="form-actualizar-password" action={updatePassword} className="space-y-5">
            <p className="text-body-md text-on-surface-variant text-center">
              Ingresa tu nueva contraseña segura para acceder al LIMS cumpliendo las reglas indicadas.
            </p>

            <div className="space-y-2">
              <label className="text-label-sm text-on-surface-variant font-medium uppercase" htmlFor="password">
                Nueva Contraseña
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
                  id="btn-toggle-password-actualizar"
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
                idPrefix="actualizar-pwd-req"
              />
            </div>

            <div className="pt-2 space-y-3">
              <button
                id="btn-guardar-password"
                type="submit"
                onClick={(e) => {
                  if (!allMet) {
                    e.preventDefault()
                    setClientError(
                      'La contraseña debe cumplir todos los requisitos indicados antes de continuar.'
                    )
                    return
                  }
                  if (!window.confirm('¿Desea confirmar el guardado de esta nueva contraseña?')) {
                    e.preventDefault()
                    return
                  }
                }}
                className="w-full bg-primary text-on-primary py-3.5 rounded-full font-bold text-body-lg shadow-md hover:shadow-lg hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                Guardar y Entrar
                <span className="material-symbols-outlined">save</span>
              </button>

              <div className="text-center pt-1">
                <Link
                  id="link-cancelar-actualizar"
                  href="/login"
                  onClick={(e) => {
                    if (!window.confirm('¿Estás seguro de que deseas salir? Se perderán los datos no guardados.')) {
                      e.preventDefault()
                    }
                  }}
                  className="text-body-sm text-primary hover:underline inline-flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-xs">arrow_back</span>
                  Cancelar y volver al inicio
                </Link>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
