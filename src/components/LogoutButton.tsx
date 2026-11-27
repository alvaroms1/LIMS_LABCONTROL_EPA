'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'

export default function LogoutButton() {
  const [showModal, setShowModal] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const modalContent = showModal && mounted ? (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="p-6 text-center space-y-4">
          <div className="mx-auto w-12 h-12 bg-error-container text-error rounded-full flex items-center justify-center mb-4">
            <span className="material-symbols-outlined text-3xl">logout</span>
          </div>
          <h2 className="text-headline-sm font-bold text-on-surface">¿Desea cerrar sesión?</h2>
          <p className="text-body-md text-on-surface-variant">
            Tendrás que volver a ingresar tus credenciales para acceder al sistema.
          </p>
        </div>
        <div className="p-4 bg-surface-container-low flex gap-3">
          <button
            type="button"
            onClick={() => setShowModal(false)}
            className="flex-1 px-4 py-2 rounded-full font-bold text-label-lg border border-outline text-on-surface hover:bg-surface-container-highest transition-colors cursor-pointer"
          >
            No
          </button>
          
          <a 
            href="/logout"
            className="flex-1 px-4 py-2 rounded-full font-bold text-label-lg bg-error text-on-error hover:opacity-90 shadow-sm transition-colors flex items-center justify-center cursor-pointer"
          >
            Sí
          </a>
        </div>
      </div>
    </div>
  ) : null

  return (
    <>
      <button 
        type="button"
        onClick={() => setShowModal(true)}
        className="flex items-center justify-center p-2 rounded-full hover:bg-error-container text-on-surface-variant hover:text-error transition-colors cursor-pointer"
        title="Cerrar sesión"
      >
        <span className="material-symbols-outlined">logout</span>
      </button>

      {mounted && typeof document !== 'undefined' && modalContent 
        ? createPortal(modalContent, document.body) 
        : null}
    </>
  )
}
