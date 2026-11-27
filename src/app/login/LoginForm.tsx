'use client'

import { useState, useRef } from 'react'
import { login } from './actions'
import Link from 'next/link'
import { useBranding } from '@/contexts/BrandingContext'

export default function LoginForm() {
  const { branding } = useBranding()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [showWelcome, setShowWelcome] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)



  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || !password) return

    setIsLoggingIn(true)
    
    const formData = new FormData(formRef.current!)
    
    try {
      const result = await login(formData)

      if (result?.error) {
        setIsLoggingIn(false)
        window.location.href = `/login?error=${encodeURIComponent(result.error)}`
        return
      }
    } catch (err: any) {
      setIsLoggingIn(false)
      window.location.href = `/login?error=${encodeURIComponent(err.message || 'Error de conexión con el servidor')}`
      return
    }

    // Login success! Show animation
    setShowWelcome(true)

    // Wait 1.8s for the beautiful welcome animation before redirecting
    setTimeout(() => {
      window.location.href = '/'
    }, 1800)
  }

  return (
    <>
      <form 
        ref={formRef}
        onSubmit={handleSubmit}
        className="space-y-5"
        autoComplete="on"
      >
        {/* Hidden inputs to capture state when native submit is triggered */}
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="password" value={password} />

        <div className="space-y-1.5">
          <label className="text-label-sm text-on-surface-variant font-medium uppercase animate-fade-in" htmlFor="email-input">
            Correo Electrónico
          </label>
          <div className="relative flex items-center">
            <input
              id="email-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-surface-container-lowest border border-outline-variant rounded-md px-4 py-3 text-body-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all duration-200"
              placeholder="Ingrese su Email"
              autoComplete="username"
            />
            <span className="material-symbols-outlined absolute right-3 text-on-surface-variant pointer-events-none">mail</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-label-sm text-on-surface-variant font-medium uppercase" htmlFor="password-input">
            Contraseña
          </label>
          <div className="relative flex items-center">
            <input
              id="password-input"
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-surface-container-lowest border border-outline-variant rounded-md pl-4 pr-12 py-3 text-body-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all duration-200"
              placeholder="••••••••"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 text-on-surface-variant hover:text-primary transition-colors flex items-center cursor-pointer p-1 rounded-full hover:bg-surface-container-high focus:outline-none"
            >
              <span className="material-symbols-outlined select-none">
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
          <div className="flex justify-end pt-1">
            <Link href="/recuperar-password" className="text-label-md text-primary hover:underline">
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
        </div>

        <div className="pt-4">
          <button
            type="submit"
            disabled={isLoggingIn}
            className="w-full cursor-pointer bg-primary text-on-primary py-3.5 rounded-full font-bold text-body-lg shadow-md hover:shadow-lg hover:opacity-95 active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoggingIn ? 'Verificando...' : 'Iniciar Sesión'}
            <span className="material-symbols-outlined">login</span>
          </button>
        </div>
      </form>

      {/* Premium Glassmorphism Welcome Overlay */}
      {showWelcome && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-surface/90 backdrop-blur-md transition-all duration-300 animate-fade-in">
          <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-3xl p-8 text-center shadow-2xl relative overflow-hidden animate-scale-up">
            
            {/* Top decorative gradient glow */}
            <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-primary via-tertiary to-secondary"></div>
            
            <div className="flex flex-col items-center space-y-6 py-6">
              {/* Premium pulsing circle with icon */}
              <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-20"></span>
                <span className="material-symbols-outlined text-4xl text-primary animate-pulse">labs</span>
              </div>
              
              <div className="space-y-2">
                <h2 className="text-headline-sm text-on-surface font-extrabold tracking-tight">
                  {branding.login_welcome_title || `¡Bienvenido a ${branding.app_name}!`}
                </h2>
                <p className="text-body-md text-on-surface-variant font-medium">
                  Cargando el módulo del LIMS...
                </p>
              </div>

              {/* High-fidelity visual loading line */}
              <div className="w-full max-w-[240px] bg-surface-container-highest h-1.5 rounded-full overflow-hidden">
                <div className="bg-primary h-full rounded-full animate-[loading_1.8s_ease-in-out_infinite] w-[40%]"></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tailwind loading keyframes style injection */}
      <style jsx global>{`
        @keyframes loading {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(250%); }
          100% { transform: translateX(-100%); }
        }
      `}</style>
    </>
  )
}
