'use client'

import { useState, useEffect } from 'react'
import { updateAvatarUrl } from './profileActions'

interface UserProfileHeaderProps {
  nombreCompleto: string
  rol: string
  initialAvatarUrl: string | null
}

const PRESET_AVATARS = [
  { name: 'Científica (F)', url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200' },
  { name: 'Científico (M)', url: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&q=80&w=200' },
  { name: 'Química (F)', url: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=200' },
  { name: 'Investigador (M)', url: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=200' },
  { name: 'Abstracto Azul', url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=200' },
  { name: 'Abstracto Violeta', url: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&q=80&w=200' },
]

export default function UserProfileHeader({ nombreCompleto, rol, initialAvatarUrl }: UserProfileHeaderProps) {
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl || '')
  const [showModal, setShowModal] = useState(false)
  const [inputUrl, setInputUrl] = useState(avatarUrl)
  const [isSaving, setIsSaving] = useState(false)
  const [currentDateStr, setCurrentDateStr] = useState('')

  useEffect(() => {
    const d = new Date()
    const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
    const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
    setCurrentDateStr(`${days[d.getDay()]} ${d.getDate()} de ${months[d.getMonth()]} del ${d.getFullYear()}`)
  }, [])

  // Get the first name
  const firstName = nombreCompleto ? nombreCompleto.split(' ')[0] : 'Usuario'

  // Format and capitalize role in Spanish
  const formatRole = (r: string) => {
    switch (r?.toLowerCase()) {
      case 'admin': return 'Administrador'
      case 'coordinador': return 'Coordinador'
      case 'analista': return 'Analista'
      case 'supervisor': return 'Supervisor'
      case 'invitado': return 'Invitado'
      case 'director': return 'Director'
      default: return r || 'Usuario'
    }
  }

  const handleSave = async (url: string) => {
    setIsSaving(true)
    try {
      const res = await updateAvatarUrl(url)
      if (res.success) {
        setAvatarUrl(url)
        setShowModal(false)
      } else {
        alert('Error al guardar la foto: ' + res.error)
      }
    } catch (err: any) {
      alert('Error: ' + err.message)
    } finally {
      setIsSaving(false)
    }
  }

  // Get initials for fallback
  const initials = nombreCompleto ? nombreCompleto.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() : 'U'

  return (
    <>
      <div className="flex items-center gap-4 sm:gap-6">
        <div className="text-right">
          <p className="text-sm font-medium text-on-surface-variant capitalize">{currentDateStr}</p>
        </div>
        <div 
          onClick={() => {
            setInputUrl(avatarUrl)
            setShowModal(true)
          }}
          className="flex items-center gap-3 cursor-pointer hover:bg-surface-container-high p-1.5 rounded-full sm:rounded-xl transition-all duration-200 group"
        >
        <div className="text-right hidden sm:block">
          <p className="font-label-md text-label-md text-on-surface font-bold group-hover:text-primary transition-colors">
            {firstName}
          </p>
          <p className="font-label-sm text-[11px] text-on-surface-variant uppercase tracking-wider">
            {formatRole(rol)}
          </p>
        </div>
        
        <div className="w-10 h-10 rounded-full bg-primary/10 border border-outline-variant flex items-center justify-center text-primary font-bold overflow-hidden shadow-sm relative group-hover:border-primary transition-all duration-200">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img 
              alt={nombreCompleto} 
              className="w-full h-full object-cover" 
              src={avatarUrl}
            />
          ) : (
            <span className="text-body-md">{initials}</span>
          )}
          
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <span className="material-symbols-outlined text-[16px] text-white">edit</span>
          </div>
        </div>
      </div>
      </div>

      {/* Modern, Beautiful Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-all animate-fade-in">
          <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-2xl overflow-hidden animate-scale-up">
            
            <div className="bg-primary px-6 py-4 flex justify-between items-center text-on-primary">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined">account_circle</span>
                <h3 className="text-title-md font-bold">Cambiar Foto de Perfil</h3>
              </div>
              <button 
                onClick={() => setShowModal(false)}
                className="cursor-pointer hover:bg-white/10 rounded-full p-1 transition-colors flex items-center"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Preset selection */}
              <div>
                <label className="text-label-md font-semibold text-on-surface mb-3 block">
                  Selecciona un avatar predefinido
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {PRESET_AVATARS.map((avatar) => (
                    <button
                      key={avatar.name}
                      onClick={() => handleSave(avatar.url)}
                      disabled={isSaving}
                      className="cursor-pointer group flex flex-col items-center p-2 rounded-xl border border-outline-variant hover:border-primary hover:bg-surface-container-high transition-all"
                    >
                      <div className="w-12 h-12 rounded-full overflow-hidden mb-1.5 border border-outline-variant group-hover:scale-105 transition-transform duration-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={avatar.url} alt={avatar.name} className="w-full h-full object-cover" />
                      </div>
                      <span className="text-[10px] text-on-surface-variant font-medium text-center truncate w-full">
                        {avatar.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative flex items-center py-2">
                <div className="flex-grow border-t border-outline-variant"></div>
                <span className="flex-shrink mx-4 text-label-sm text-on-surface-variant">o usa una URL externa</span>
                <div className="flex-grow border-t border-outline-variant"></div>
              </div>

              {/* Custom URL form */}
              <div className="space-y-4">
                <div>
                  <label className="text-label-md font-semibold text-on-surface mb-2 block">
                    Enlace de la imagen (URL)
                  </label>
                  <input
                    type="url"
                    value={inputUrl}
                    onChange={(e) => setInputUrl(e.target.value)}
                    placeholder="https://ejemplo.com/mi-foto.jpg"
                    className="w-full bg-surface border border-outline-variant rounded-xl px-4 py-2.5 text-body-md outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    onClick={() => setShowModal(false)}
                    disabled={isSaving}
                    className="px-4 py-2 rounded-full text-label-md font-bold text-on-surface-variant hover:bg-surface-container-high transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={() => handleSave(inputUrl)}
                    disabled={isSaving || !inputUrl}
                    className="bg-primary text-on-primary px-5 py-2 rounded-full text-label-md font-bold hover:shadow-md hover:opacity-95 active:scale-95 transition-all flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSaving ? (
                      <>
                        <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>
                        Guardando...
                      </>
                    ) : (
                      'Guardar'
                    )}
                  </button>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}
    </>
  )
}
