'use client'

import React, { useState, useEffect, useRef } from 'react'
import { getSolicitudes, getClientes, crearSolicitud, eliminarSolicitud } from './actions'
import { useRoleContext } from '@/contexts/UserRoleContext'

interface Cliente {
  id: string
  nombre_empresa: string
  nit: string
}

interface Solicitud {
  id: string
  radicado: string
  tipo_solicitud: string
  cliente_id: string | null
  archivo_pdf_url: string | null
  estado: string
  created_at: string
  detalles?: any
  clientes?: Cliente | null
}

export default function SolicitudesPage() {
  const { effectiveRole } = useRoleContext()
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([])
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteMotivo, setDeleteMotivo] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [loading, setLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  // Form states
  const [radicado, setRadicado] = useState('')
  const [tipo, setTipo] = useState('Control y Seguimiento EPA')
  const [clienteId, setClienteId] = useState('')
  const [funcionarioAprueba, setFuncionarioAprueba] = useState('')
  const [file, setFile] = useState<File | null>(null)
  
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    cargarDatos()
  }, [])

  async function cargarDatos() {
    setLoading(true)
    const [solics, clis] = await Promise.all([
      getSolicitudes(),
      getClientes()
    ])
    setSolicitudes(solics)
    setClientes(clis)
    
    // Auto-generate next radicado if empty
    if (solics.length >= 0) {
      const year = new Date().getFullYear()
      setRadicado(`RAD-${year}-${String(solics.length + 1).padStart(4, '0')}`)
    }
    
    setLoading(false)
  }

  const handleCloseModal = () => {
    if (window.confirm("¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.")) {
      setModalOpen(false)
      setRadicado('')
      setTipo('Control y Seguimiento EPA')
      setClienteId('')
      setFuncionarioAprueba('')
      setFile(null)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!window.confirm("¿Está seguro de que desea guardar la información registrada?")) return;
    
    setIsSubmitting(true)

    const formData = new FormData()
    formData.append('radicado', radicado)
    formData.append('tipo_solicitud', tipo)
    if (clienteId) {
      formData.append('cliente_id', clienteId)
    }
    if (file) {
      formData.append('pdf_file', file)
    } else {
      alert('Por favor adjunte el archivo PDF.')
      setIsSubmitting(false)
      return
    }
    formData.append('detalles', JSON.stringify({ funcionario_aprueba: funcionarioAprueba }))

    const res = await crearSolicitud(formData)
    setIsSubmitting(false)

    if (res.success) {
      setModalOpen(false)
      setFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      cargarDatos()
    } else {
      alert(res.error || 'Error al crear solicitud')
    }
  }

  async function handleConfirmDelete(e: React.FormEvent) {
    e.preventDefault()
    if (!deletingId || !deleteMotivo.trim()) return

    setIsDeleting(true)
    const res = await eliminarSolicitud(deletingId, deleteMotivo)
    setIsDeleting(false)

    if (res.success) {
      setDeletingId(null)
      setDeleteMotivo('')
      cargarDatos()
    } else {
      alert(res.error || 'Error al eliminar')
    }
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-on-surface">Gestión de Solicitudes</h1>
          <p className="text-on-surface-variant mt-2">Radicación de solicitudes iniciales de servicio (Internas y Externas)</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="bg-primary hover:bg-primary/90 text-on-primary px-4 py-2 rounded-xl flex items-center gap-2 font-medium shadow-md shadow-primary/20 transition-all active:scale-95">
          <span className="material-symbols-outlined">add</span>
          Nueva Solicitud
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center p-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      ) : (
        <div className="bg-surface/80 backdrop-blur-md rounded-2xl shadow-sm border border-outline-variant/30 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container/50 border-b border-outline-variant/30">
                <th className="p-4 font-semibold text-sm text-on-surface-variant">Radicado</th>
                <th className="p-4 font-semibold text-sm text-on-surface-variant">Fecha</th>
                <th className="p-4 font-semibold text-sm text-on-surface-variant">Tipo</th>
                <th className="p-4 font-semibold text-sm text-on-surface-variant">Cliente</th>
                <th className="p-4 font-semibold text-sm text-on-surface-variant">Autorización de Servicio</th>
                <th className="p-4 font-semibold text-sm text-on-surface-variant">Estado</th>
                {effectiveRole === 'admin' && <th className="p-4 font-semibold text-sm text-on-surface-variant text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {solicitudes.length === 0 ? (
                <tr>
                  <td colSpan={effectiveRole === 'admin' ? 7 : 6} className="p-8 text-center text-on-surface-variant">
                    No hay solicitudes radicadas aún.
                  </td>
                </tr>
              ) : (
                solicitudes.map(s => (
                  <tr key={s.id} className="border-b border-outline-variant/30 hover:bg-surface-container/20">
                    <td className="p-4 font-medium text-primary">{s.radicado}</td>
                    <td className="p-4 text-sm">{new Date(s.created_at).toLocaleDateString()}</td>
                    <td className="p-4 text-sm">
                      <span className="px-2 py-1 bg-secondary-container text-on-secondary-container rounded-md text-xs">
                        {s.tipo_solicitud}
                      </span>
                    </td>
                    <td className="p-4 text-sm">{s.clientes?.nombre_empresa || s.detalles?.cliente_interno || 'N/A'}</td>
                    <td className="p-4">
                      {s.archivo_pdf_url ? (
                        <a href={s.archivo_pdf_url} target="_blank" rel="noreferrer" className="text-primary hover:underline text-sm flex items-center gap-1">
                          <span className="material-symbols-outlined text-[18px]">picture_as_pdf</span>
                          Ver Autorización
                        </a>
                      ) : (
                        <span className="text-sm text-on-surface-variant opacity-50">Sin adjunto</span>
                      )}
                    </td>
                    <td className="p-4">
                      <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">
                        {s.estado}
                      </span>
                    </td>
                    {effectiveRole === 'admin' && (
                      <td className="p-4 text-right">
                        <button
                          onClick={() => setDeletingId(s.id)}
                          className="text-error hover:bg-error/10 p-2 rounded-full transition-colors"
                          title="Eliminar Radicado"
                        >
                          <span className="material-symbols-outlined text-[20px]">delete</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Nueva Solicitud */}
      {modalOpen && (
        <div className="fixed inset-0 bg-on-background/20 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-outline-variant/30">
            <div className="px-6 py-4 border-b border-outline-variant/30 flex justify-between items-center bg-surface-container/30">
              <h3 className="text-xl font-semibold text-on-surface">Radicar Nueva Solicitud</h3>
              <button onClick={handleCloseModal} className="text-on-surface-variant hover:text-error transition-colors">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-on-surface mb-1">Nº Radicado</label>
                  <input
                    type="text"
                    required
                    value={radicado}
                    onChange={e => setRadicado(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-outline focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all bg-surface"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-on-surface mb-1">Tipo de Solicitud</label>
                  <select
                    value={tipo}
                    onChange={e => setTipo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-outline focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all bg-surface"
                  >
                    <option value="Control y Seguimiento EPA">Control y Seguimiento EPA</option>
                    <option value="Solicitud Cliente Externo">Solicitud Cliente Externo</option>
                    <option value="Investigación / Academia">Investigación / Academia</option>
                    <option value="Sentencia / Convenio">Sentencia / Convenio</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-on-surface mb-1">Funcionario que aprueba</label>
                  <select
                    value={funcionarioAprueba}
                    onChange={e => setFuncionarioAprueba(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-outline focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all bg-surface"
                    required
                  >
                    <option value="">-- Seleccionar Funcionario --</option>
                    <option value="Dra LEYDY TORRES - PE EPA">Dra LEYDY TORRES - PE EPA</option>
                    <option value="Dr ALFONSO CAPELLA - STDS EPA">Dr ALFONSO CAPELLA - STDS EPA</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-on-surface mb-1">Cliente</label>
                  <select
                    value={clienteId}
                    onChange={e => setClienteId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-outline focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all bg-surface"
                    required
                  >
                    <option value="">-- Seleccionar Cliente --</option>
                    <option value="SUBDIRECCION_TECNICA">SUBDIRECCIÓN TÉCNICA DS EPA</option>
                    {clientes.map(c => (
                      <option key={c.id} value={c.id}>{c.nombre_empresa} (NIT: {c.nit})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-on-surface mb-1">Autorización de Servicio (Obligatorio)*</label>
                  <input
                    type="file"
                    accept=".pdf"
                    required
                    ref={fileInputRef}
                    onChange={e => {
                      const selectedFile = e.target.files?.[0]
                      if (selectedFile) {
                        if (selectedFile.size > 5 * 1024 * 1024) {
                          alert('El archivo supera el límite de 5MB. Por favor, suba un PDF más liviano.')
                          e.target.value = ''
                          setFile(null)
                        } else {
                          setFile(selectedFile)
                        }
                      } else {
                        setFile(null)
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-outline focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all bg-surface file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
                  />
                </div>
              </div>

              <div className="mt-8 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-on-surface-variant hover:bg-surface-container rounded-xl transition-colors font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2 bg-primary text-on-primary rounded-xl hover:bg-primary/90 transition-colors font-medium flex items-center gap-2 disabled:opacity-50"
                >
                  {isSubmitting && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>}
                  Radicar Solicitud
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Eliminación */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-surface-container-lowest rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-6 border-b border-outline-variant/30">
              <h2 className="text-xl font-bold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-error">warning</span>
                Eliminar Solicitud
              </h2>
              <button
                onClick={() => {
                  setDeletingId(null)
                  setDeleteMotivo('')
                }}
                className="text-on-surface-variant hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            
            <form onSubmit={handleConfirmDelete} className="p-6">
              <p className="text-sm text-on-surface-variant mb-4">
                Esta acción no se puede deshacer. Por favor, indique el motivo por el cual está eliminando este radicado.
              </p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-on-surface mb-1">Motivo (Obligatorio)*</label>
                  <textarea
                    required
                    rows={3}
                    value={deleteMotivo}
                    onChange={e => setDeleteMotivo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-outline focus:border-error focus:ring-1 focus:ring-error outline-none transition-all bg-surface"
                    placeholder="Justificación de la eliminación..."
                  />
                </div>
              </div>
              
              <div className="mt-8 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setDeletingId(null)
                    setDeleteMotivo('')
                  }}
                  className="px-4 py-2 text-on-surface-variant hover:bg-surface-container rounded-xl transition-colors font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isDeleting || !deleteMotivo.trim()}
                  className="px-4 py-2 bg-error text-white rounded-xl hover:bg-error/90 transition-colors font-medium shadow-md shadow-error/20 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isDeleting ? (
                    <span className="material-symbols-outlined animate-spin text-[20px]">refresh</span>
                  ) : (
                    <span className="material-symbols-outlined text-[20px]">delete</span>
                  )}
                  {isDeleting ? 'Eliminando...' : 'Eliminar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
