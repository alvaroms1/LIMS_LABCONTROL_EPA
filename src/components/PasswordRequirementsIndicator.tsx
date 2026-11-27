'use client'

import React from 'react'

export interface PasswordRequirementsIndicatorProps {
  password: string
  idPrefix?: string
}

export function evaluatePasswordRequirements(password: string) {
  const rules = [
    {
      id: 'min-length',
      label: 'Mínimo 8 caracteres',
      met: password.length >= 8,
    },
    {
      id: 'uppercase',
      label: 'Al menos una letra mayúscula (A-Z)',
      met: /[A-Z]/.test(password),
    },
    {
      id: 'number',
      label: 'Al menos un número (0-9)',
      met: /[0-9]/.test(password),
    },
    {
      id: 'special',
      label: 'Al menos un carácter especial (ej. !@#$%&*...)',
      met: /[^A-Za-z0-9\s]/.test(password),
    },
  ]

  const score = rules.filter((r) => r.met).length
  const allMet = score === rules.length

  let strengthLabel = 'Sin ingresar'
  let strengthColor = 'bg-outline-variant'
  let strengthTextColor = 'text-on-surface-variant'

  if (password.length > 0) {
    if (score <= 2) {
      strengthLabel = 'Débil'
      strengthColor = 'bg-error'
      strengthTextColor = 'text-error'
    } else if (score === 3) {
      strengthLabel = 'Media'
      strengthColor = 'bg-amber-500'
      strengthTextColor = 'text-amber-600 dark:text-amber-400'
    } else {
      strengthLabel = 'Fuerte'
      strengthColor = 'bg-primary'
      strengthTextColor = 'text-primary'
    }
  }

  return { rules, score, allMet, strengthLabel, strengthColor, strengthTextColor }
}

export default function PasswordRequirementsIndicator({
  password,
  idPrefix = 'pwd-req',
}: PasswordRequirementsIndicatorProps) {
  const { rules, score, strengthLabel, strengthColor, strengthTextColor } =
    evaluatePasswordRequirements(password)

  return (
    <div
      id={`${idPrefix}-container`}
      className="bg-surface-container-low border border-outline-variant/70 rounded-xl p-3.5 space-y-3 transition-all"
      aria-live="polite"
    >
      {/* Barra de nivel de fortaleza */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-on-surface-variant uppercase tracking-wider">
            Seguridad de la contraseña
          </span>
          <span id={`${idPrefix}-strength-label`} className={`font-bold ${strengthTextColor}`}>
            {strengthLabel}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5 h-1.5 w-full">
          {[1, 2, 3, 4].map((step) => (
            <div
              key={step}
              className={`h-full rounded-full transition-all duration-300 ${
                password.length > 0 && score >= step
                  ? strengthColor
                  : 'bg-outline-variant/40'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Checklist de condiciones */}
      <div className="space-y-1">
        <p className="text-xs font-medium text-on-surface-variant">
          La contraseña debe cumplir las siguientes condiciones:
        </p>
        <ul id={`${idPrefix}-list`} className="space-y-1.5 pt-0.5">
          {rules.map((rule) => (
            <li
              key={rule.id}
              id={`${idPrefix}-item-${rule.id}`}
              data-met={rule.met}
              className={`flex items-center gap-2 text-xs transition-colors duration-200 ${
                rule.met
                  ? 'text-primary font-medium'
                  : 'text-on-surface-variant'
              }`}
            >
              <span
                className={`material-symbols-outlined text-base leading-none transition-transform duration-200 ${
                  rule.met ? 'text-primary scale-105' : 'text-outline'
                }`}
                aria-hidden="true"
              >
                {rule.met ? 'check_circle' : 'radio_button_unchecked'}
              </span>
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
