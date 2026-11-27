'use client'

import { useState } from 'react'
import { deleteUser } from './actions'

interface DeleteUserButtonProps {
  userId: string
  userName: string
}

export default function DeleteUserButton({ userId, userName }: DeleteUserButtonProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [motivo, setMotivo] = useState('')

  const handleDelete = async () => {
    if (!motivo.trim()) return

    if (!confirm("¿Está seguro de que desea guardar la información registrada?")) {
      return
    }

    setIsDeleting(true)
    try {
      const res = await deleteUser(userId, motivo)
      if (!res.success) {
        alert(`Error al eliminar usuario: ${res.error}`)
      }
      setModalOpen(false)
    } catch (err: any) {
      alert(`Error de red: ${err.message}`)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      <button
        onClick={() => setModalOpen(true)}
        disabled={isDeleting}
        className="cursor-pointer bg-error-container/20 hover:bg-error text-error hover:text-on-error p-2 rounded-lg transition-all duration-200 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
        title="Eliminar de forma permanente"
      >
        {isDeleting ? (
          <span className="animate-spin h-5 w-5 border-2 border-current border-t-transparent rounded-full"></span>
        ) : (
          <span className="material-symbols-outlined text-[20px]">delete</span>
        )}
      </button>

      {/* MODAL DE ELIMINACIÓN CON MOTIVO */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-unit-md animate-fade-in">
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col">
            <div className="p-unit-md bg-error/10 border-b border-error/20 flex justify-between items-center">
              <div className="flex items-center gap-unit-sm">
                <span className="material-symbols-outlined text-error">warning</span>
                <h4 className="font-bold text-error">Confirmar Eliminación de Usuario</h4>
              </div>
              <button 
                onClick={() => {
                  if (confirm("¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.")) {
                    setModalOpen(false)
                  }
                }}
                className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-unit-lg space-y-4">
              <p className="text-body-md text-on-surface">
                ¿Está seguro que desea eliminar permanentemente al usuario <strong>{userName}</strong>? Esta acción revocará todos sus accesos y no se puede deshacer.
              </p>
              <div className="space-y-1.5">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Motivo de eliminación (obligatorio)*</label>
                <textarea 
                  value={motivo} 
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ej: Retiro del analista, cuenta duplicada (Auditoría ISO 17025)..."
                  required
                  rows={3}
                  className="w-full bg-white border border-outline-variant rounded-xl px-4 py-3 text-body-md outline-none focus:ring-2 focus:ring-error resize-none"
                />
              </div>

              <div className="pt-4 border-t border-outline-variant flex justify-end gap-3">
                <button 
                  type="button" 
                  onClick={() => {
                    if (confirm("¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.")) {
                      setModalOpen(false)
                    }
                  }}
                  className="border border-outline-variant text-on-surface text-sm font-bold px-5 py-2.5 rounded-xl cursor-pointer hover:bg-surface-container-high transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="button" 
                  disabled={!motivo.trim() || isDeleting}
                  onClick={handleDelete}
                  className="bg-error hover:bg-error/90 text-on-error text-sm font-bold px-6 py-2.5 rounded-xl cursor-pointer flex items-center gap-1.5 transition-all shadow-md active:scale-95 disabled:opacity-50"
                >
                  {isDeleting ? 'Eliminando...' : 'Eliminar Usuario'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
