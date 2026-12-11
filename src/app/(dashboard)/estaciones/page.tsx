'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { useRoleContext } from '@/contexts/UserRoleContext'
import { 
  getEstacionesConMetricas, 
  crearEstacion, 
  actualizarEstacion, 
  eliminarEstacion,
  EstacionConMetricas 
} from './actions'
import LocationPickerMap from '@/components/LocationPickerMap'
import StationDetailMap from '@/components/StationDetailMap'
import {
  CARTAGENA_LOCALIDADES,
  STATION_CATEGORY_META,
  detectStationCategory,
  generateStationCode,
  getNextStationConsecutive,
  type StationCategory,
} from '@/utils/limsCodes'

export default function EstacionesPage() {
  const [estaciones, setEstaciones] = useState<EstacionConMetricas[]>([])
  const [selectedEstacion, setSelectedEstacion] = useState<EstacionConMetricas | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Roles y acceso
  const { effectiveRole: userRole } = useRoleContext()
  const [authLoading, setAuthLoading] = useState(false)

  // Filtro
  const [busqueda, setBusqueda] = useState('')

  // Modales
  const [modalOpen, setModalOpen] = useState(false)
  const [editingEstacion, setEditingEstacion] = useState<EstacionConMetricas | null>(null)

  // Campos de formulario
  const [formNombre, setFormNombre] = useState('')
  const [formCategoria, setFormCategoria] = useState<StationCategory>('cartagena_localidad')
  const [formLocalityNumber, setFormLocalityNumber] = useState<number>(1)
  const [formClientConsecutive, setFormClientConsecutive] = useState<number>(1)
  const [formZona, setFormZona] = useState('')
  const [formLatitud, setFormLatitud] = useState('')
  const [formLongitud, setFormLongitud] = useState('')
  const [formTipoMatriz, setFormTipoMatriz] = useState('')
  const [formFotos, setFormFotos] = useState<string[]>([]) // Array de base64

  // Carrusel / Visor de imágenes activo
  const [activePhotoIndex, setActivePhotoIndex] = useState(0)

  // Modal Auditoría de Eliminación
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    id: string;
    motivo: string;
  }>({ isOpen: false, id: '', motivo: '' })

  // Verificar autenticación y rol (ahora provisto por UserRoleContext)

  // Cargar datos
  async function cargarDatos() {
    setLoading(true)
    setError(null)
    try {
      const data = await getEstacionesConMetricas()
      setEstaciones(data)
      // Si hay una estación seleccionada, actualizar su estado con la nueva información
      if (selectedEstacion) {
        const actualizada = data.find(e => e.id === selectedEstacion.id)
        if (actualizada) {
          setSelectedEstacion(actualizada)
        }
      }
    } catch (err: any) {
      console.error(err)
      setError('Error al conectar con la base de datos de Supabase.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (userRole === 'admin' || userRole === 'director' || userRole === 'coordinador') {
      cargarDatos()
    }
  }, [userRole])

  // Abrir modal para crear
  function handleAbrirCrear() {
    setEditingEstacion(null)
    setFormNombre('')
    setFormCategoria('cartagena_localidad')
    setFormLocalityNumber(1)
    setFormClientConsecutive(1)
    setFormZona('')
    setFormLatitud('')
    setFormLongitud('')
    setFormTipoMatriz('')
    setFormFotos([])
    setModalOpen(true)
  }

  // Abrir modal para editar
  function handleAbrirEditar(est: EstacionConMetricas, e: React.MouseEvent) {
    e.stopPropagation()
    setEditingEstacion(est)
    setFormNombre(est.nombre)
    setFormCategoria(est.categoria_estacion || detectStationCategory(est.codigo_estacion) || 'cartagena_localidad')
    setFormZona(est.zona || '')
    setFormLatitud(est.latitud.toString())
    setFormLongitud(est.longitud.toString())
    setFormTipoMatriz(est.tipo_matriz)
    setFormFotos(est.fotos)
    setModalOpen(true)
  }

  // Manejar subida de fotos (FileReader a base64)
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files) return
    const files = Array.from(e.target.files)
    
    // Limitar a 5 fotos máximo en total
    const cupoDisponible = 5 - formFotos.length
    const filesToProcess = files.slice(0, cupoDisponible)

    if (files.length > cupoDisponible) {
      alert('Solo se permite un máximo de 5 fotografías por estación.')
    }

    filesToProcess.forEach(file => {
      const reader = new FileReader()
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setFormFotos(prev => [...prev, reader.result as string])
        }
      }
      reader.readAsDataURL(file)
    })
  }

  // Eliminar foto temporal del formulario
  function handleEliminarFotoForm(index: number) {
    setFormFotos(prev => prev.filter((_, i) => i !== index))
  }

  function handleCancelarEstacion() {
    if (confirm('¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.')) {
      setModalOpen(false)
    }
  }

  // Guardar datos
  async function handleGuardarEstacion(e: React.FormEvent) {
    e.preventDefault()
    const lat = parseFloat(formLatitud)
    const lng = parseFloat(formLongitud)

    if (!formNombre || isNaN(lat) || isNaN(lng) || !formTipoMatriz) {
      alert('Por favor complete todos los campos requeridos.')
      return
    }

    if (!confirm('¿Está seguro de que desea guardar la información registrada?')) {
      return
    }

    setIsSubmitting(true)
    try {
      if (editingEstacion) {
        // Editar
        const res = await actualizarEstacion(editingEstacion.id, {
          nombre: formNombre,
          latitud: lat,
          longitud: lng,
          tipoMatriz: formTipoMatriz,
          codigoEstacion: editingEstacion.codigo_estacion,
          zona: formZona || null,
          fotos: formFotos
        })

        if (res.success) {
          const updatedEst: EstacionConMetricas = {
            ...editingEstacion,
            nombre: formNombre,
            latitud: lat,
            longitud: lng,
            tipo_matriz: formTipoMatriz,
            zona: formZona || null,
            fotos: formFotos
          }
          setEstaciones(prev => prev.map(e => e.id === editingEstacion.id ? updatedEst : e))
          if (selectedEstacion?.id === editingEstacion.id) {
            setSelectedEstacion(updatedEst)
          }
          setModalOpen(false)
          await cargarDatos()
        } else {
          alert('Error al actualizar estación: ' + res.error)
        }
      } else {
        // Crear nuevo
        const res = await crearEstacion({
          nombre: formNombre,
          latitud: lat,
          longitud: lng,
          tipoMatriz: formTipoMatriz,
          categoriaEstacion: formCategoria,
          localityNumber: formLocalityNumber,
          clientConsecutive: formClientConsecutive,
          zona: formZona,
          fotos: formFotos
        })

        if (res.success) {
          setModalOpen(false)
          await cargarDatos()
        } else {
          alert('Error al registrar estación: ' + res.error)
        }
      }
    } catch (err: any) {
      alert('Error inesperado: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Eliminar estación (inicia flujo modal)
  function handleEliminarEstacion(id: string, e: React.MouseEvent) {
    e.stopPropagation()
    setDeleteModal({ isOpen: true, id, motivo: '' })
  }

  // Confirmar eliminación de estación con motivo
  async function confirmarEliminacion() {
    if (!deleteModal.motivo.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await eliminarEstacion(deleteModal.id, deleteModal.motivo);
      if (res.success) {
        if (selectedEstacion?.id === deleteModal.id) {
          setSelectedEstacion(null);
        }
        await cargarDatos();
      } else {
        alert(res.error);
      }
      setDeleteModal({ isOpen: false, id: '', motivo: '' });
    } catch (err: any) {
      alert('Error al eliminar: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  // Filtrar estaciones
  const estacionesFiltradas = estaciones.filter(est => {
    return est.nombre.toLowerCase().includes(busqueda.toLowerCase()) || 
           est.codigo_estacion.toLowerCase().includes(busqueda.toLowerCase())
  })

  // Retorno si está cargando autenticación
  if (authLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-unit-md">
        <span className="material-symbols-outlined text-[48px] text-primary animate-spin">progress_activity</span>
        <p className="text-on-surface-variant font-medium">Verificando nivel de acceso...</p>
      </div>
    )
  }

  // Verificar si rol está permitido
  const isAuthorized = userRole === 'admin' || userRole === 'director' || userRole === 'coordinador'
  if (!isAuthorized) {
    return (
      <div className="flex flex-col items-center justify-center p-unit-xl text-center bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-sm max-w-md mx-auto my-12 gap-unit-md">
        <span className="material-symbols-outlined text-[64px] text-status-error animate-pulse">lock</span>
        <h3 className="font-bold text-headline-sm text-on-surface">Acceso Restringido</h3>
        <p className="text-on-surface-variant text-body-md">
          Este módulo está restringido únicamente para los perfiles de <strong>Administrador</strong>, <strong>Director</strong> y <strong>Coordinador</strong>. Por favor contacta al administrador de calidad LIMS si consideras que debes tener acceso.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-unit-lg w-full">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-unit-md border-b border-outline-variant pb-unit-md">
        <div>
          <h1 className="text-headline-md font-bold text-on-surface">Estaciones de Monitoreo</h1>
          <p className="text-body-sm text-on-surface-variant">Gestión de puntos de control ambiental y archivos multimedia georreferenciados</p>
        </div>
        <button 
          onClick={handleAbrirCrear}
          className="flex items-center justify-center gap-2 bg-primary hover:bg-primary-container text-on-primary font-bold px-5 py-2.5 rounded-xl cursor-pointer shadow-md hover:shadow-lg active:scale-95 transition-all"
        >
          <span className="material-symbols-outlined font-bold">add</span>
          Crear Estación
        </button>
      </div>

      {error && (
        <div className="bg-status-error/10 border border-status-error/30 text-status-error p-unit-md rounded-xl font-medium">
          {error}
        </div>
      )}

      {/* Grid Principal */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-unit-lg items-start">
        
        {/* Panel Izquierdo: Lista y Filtro (Col 1 y 2) */}
        <div className="lg:col-span-2 flex flex-col gap-unit-md">
          {/* Caja de Búsqueda */}
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-unit-sm shadow-sm flex items-center relative">
            <span className="material-symbols-outlined absolute left-4 text-on-surface-variant pointer-events-none">search</span>
            <input 
              type="text" 
              placeholder="Buscar estación por nombre o código..." 
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full bg-surface-container-low/50 border border-outline-variant rounded-xl pl-11 pr-4 py-2.5 text-body-md outline-none focus:ring-2 focus:ring-primary focus:bg-white transition-all"
            />
          </div>

          {/* Tabla de Estaciones */}
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant overflow-hidden shadow-sm">
            {loading ? (
              <div className="p-unit-xl flex flex-col items-center justify-center gap-unit-md">
                <span className="material-symbols-outlined text-[48px] text-primary animate-spin">progress_activity</span>
                <p className="text-on-surface-variant font-medium">Cargando estaciones de monitoreo...</p>
              </div>
            ) : estacionesFiltradas.length === 0 ? (
              <div className="p-unit-xl text-center flex flex-col items-center justify-center gap-unit-sm">
                <span className="material-symbols-outlined text-[64px] text-outline-variant">explore_off</span>
                <h3 className="font-bold text-on-surface text-headline-sm">No se encontraron estaciones</h3>
                <p className="text-on-surface-variant text-body-md">Utiliza el botón "Crear Estación" para agregar una nueva.</p>
              </div>
            ) : (
              <div className="overflow-x-auto w-full scrollbar-thin">
                <table className="w-full min-w-[800px] text-left border-collapse">
                  <thead className="bg-surface-container-low">
                    <tr className="border-b border-outline-variant">
                      <th className="px-6 py-4 font-bold text-label-md text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Código</th>
                      <th className="px-6 py-4 font-bold text-label-md text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Estación de Monitoreo</th>
                      <th className="px-6 py-4 font-bold text-label-md text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Matriz</th>
                      <th className="px-6 py-4 font-bold text-label-md text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Último Monitoreo</th>
                      <th className="px-6 py-4 font-bold text-label-md text-on-surface-variant uppercase tracking-wider text-right whitespace-nowrap">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {estacionesFiltradas.map((est) => (
                      <tr 
                        key={est.id} 
                        onClick={() => {
                          setSelectedEstacion(est)
                          setActivePhotoIndex(0)
                        }}
                        className={`hover:bg-surface-container/60 transition-colors cursor-pointer ${
                          selectedEstacion?.id === est.id ? 'bg-primary/5 hover:bg-primary/10' : ''
                        }`}
                      >
                        <td className="px-6 py-4 font-bold font-mono text-primary text-body-md whitespace-nowrap">
                          {est.codigo_estacion}
                        </td>
                        <td className="px-6 py-4 font-medium text-on-surface text-body-md whitespace-nowrap">
                          {est.nombre}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2.5 py-1 rounded-lg text-[11px] font-bold border uppercase tracking-wider ${
                            est.tipo_matriz.toLowerCase().includes('agua') ? 'bg-blue-50 text-blue-700 border-blue-200' :
                            est.tipo_matriz.toLowerCase().includes('vertimiento') ? 'bg-purple-50 text-purple-700 border-purple-200' :
                            est.tipo_matriz.toLowerCase().includes('lodo') ? 'bg-amber-50 text-amber-800 border-amber-200' :
                            est.tipo_matriz.toLowerCase().includes('alimento') || est.tipo_matriz.toLowerCase().includes('fruta') ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            'bg-slate-50 text-slate-700 border-slate-200'
                          }`}>
                            {est.tipo_matriz}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-on-surface-variant text-body-sm whitespace-nowrap">
                          {est.fechaUltimoMonitoreo ? (
                            new Date(est.fechaUltimoMonitoreo.split('T')[0] + 'T12:00:00').toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
                          ) : (
                            <span className="text-on-surface-variant italic text-xs">Sin registros</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-2">
                            {/* Editar */}
                            <button 
                              onClick={(e) => handleAbrirEditar(est, e)}
                              title="Editar Estación"
                              className="p-1.5 text-primary hover:bg-primary/5 rounded-lg border border-primary/20 flex items-center justify-center cursor-pointer transition-all active:scale-90"
                            >
                              <span className="material-symbols-outlined text-sm">edit</span>
                            </button>
                            {/* Eliminar */}
                            <button 
                              onClick={(e) => handleEliminarEstacion(est.id, e)}
                              title="Eliminar Estación"
                              className="p-1.5 text-status-error hover:bg-red-55 rounded-lg border border-status-error/20 flex items-center justify-center cursor-pointer transition-all active:scale-90"
                            >
                              <span className="material-symbols-outlined text-sm text-status-error">close</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Panel Derecho: Visor de Fotos / Multimedia */}
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-unit-lg shadow-sm flex flex-col gap-unit-md min-h-[440px]">
          <div className="border-b border-outline-variant pb-unit-sm">
            <h3 className="font-bold text-on-surface text-headline-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">photo_library</span>
              Visor de Imágenes
            </h3>
            <p className="text-xs text-on-surface-variant">Archivos multimedia anexados de la estación seleccionada</p>
          </div>

          {!selectedEstacion ? (
            <div className="flex-grow flex flex-col items-center justify-center text-center p-unit-lg gap-unit-sm opacity-60">
              <span className="material-symbols-outlined text-[64px] text-outline-variant">info</span>
              <p className="text-body-sm font-medium text-on-surface-variant max-w-xs">Selecciona una estación de monitoreo en el listado para cargar sus fotografías registradas.</p>
            </div>
          ) : !selectedEstacion.fotos || selectedEstacion.fotos.length === 0 ? (
            <div className="flex-grow flex flex-col items-center justify-center text-center p-unit-lg gap-unit-sm bg-surface-container-low/30 rounded-xl border border-dashed border-outline-variant/60">
              <span className="material-symbols-outlined text-[64px] text-on-surface-variant opacity-40">broken_image</span>
              <p className="text-body-sm font-semibold text-on-surface-variant">{selectedEstacion.nombre}</p>
              <p className="text-xs text-on-surface-variant max-w-xs">No hay fotografías anexadas para esta estación de monitoreo.</p>
              <button 
                onClick={(e) => handleAbrirEditar(selectedEstacion, e)}
                className="mt-2 text-xs font-bold text-primary border border-primary/30 bg-primary/5 hover:bg-primary/10 rounded-lg px-3 py-1.5 cursor-pointer"
              >
                Anexar Fotografías
              </button>
            </div>
          ) : (
            <div className="flex-grow flex flex-col gap-4">
              <p className="text-xs font-bold text-primary uppercase tracking-wider">{selectedEstacion.nombre} ({selectedEstacion.codigo_estacion})</p>
              
              {/* Contenedor del Visor Principal */}
              <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-outline-variant bg-surface-container-high flex items-center justify-center shadow-inner group">
                <img 
                  src={selectedEstacion.fotos[activePhotoIndex]} 
                  alt={`Estación ${selectedEstacion.nombre}`} 
                  className="w-full h-full object-cover transition-all duration-500 hover:scale-105"
                />

                {/* Flechas de carrusel */}
                {selectedEstacion.fotos.length > 1 && (
                  <>
                    <button 
                      onClick={() => setActivePhotoIndex(prev => (prev === 0 ? selectedEstacion.fotos.length - 1 : prev - 1))}
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center cursor-pointer hover:bg-black/60 transition-colors shadow"
                    >
                      <span className="material-symbols-outlined text-sm font-bold">arrow_back_ios</span>
                    </button>
                    <button 
                      onClick={() => setActivePhotoIndex(prev => (prev === selectedEstacion.fotos.length - 1 ? 0 : prev + 1))}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center cursor-pointer hover:bg-black/60 transition-colors shadow"
                    >
                      <span className="material-symbols-outlined text-sm font-bold">arrow_forward_ios</span>
                    </button>
                  </>
                )}

                {/* Indicador absoluto de índice */}
                <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded font-mono">
                  {activePhotoIndex + 1} / {selectedEstacion.fotos.length}
                </span>
              </div>

              {/* Miniaturas de Fotografías */}
              <div className="flex flex-wrap gap-2">
                {selectedEstacion.fotos.map((foto, index) => (
                  <button 
                    key={index}
                    onClick={() => setActivePhotoIndex(index)}
                    className={`w-12 h-12 rounded-lg overflow-hidden border-2 transition-all ${
                      activePhotoIndex === index ? 'border-primary scale-105 shadow-md' : 'border-outline-variant hover:border-outline'
                    }`}
                  >
                    <img src={foto} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-3">
                <StationDetailMap 
                  lat={selectedEstacion.latitud} 
                  lng={selectedEstacion.longitud} 
                  nombre={selectedEstacion.nombre}
                />
                <div className="bg-surface-container-low p-3 rounded-xl border border-outline-variant/30 text-[11px] text-on-surface-variant flex flex-col gap-1">
                  <p><strong>GPS:</strong> {selectedEstacion.latitud.toFixed(4)}, {selectedEstacion.longitud.toFixed(4)}</p>
                  <p><strong>Matriz:</strong> {selectedEstacion.tipo_matriz}</p>
                  <p><strong>Fecha Creación:</strong> {new Date(selectedEstacion.created_at).toLocaleDateString()}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MODAL PARA CREAR O EDITAR ESTACIÓN */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-unit-md">
          <div className="bg-surface-container-lowest rounded-2xl max-w-xl w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col max-h-[90vh] animate-scale-up">
            
            {/* Header del Modal */}
            <div className="p-unit-md bg-surface-container-low border-b border-outline-variant flex justify-between items-center">
              <div className="flex items-center gap-unit-sm">
                <span className="material-symbols-outlined text-primary">explore</span>
                <h4 className="font-bold text-on-surface">
                  {editingEstacion ? `Editar Estación: ${editingEstacion.codigo_estacion}` : 'Registrar Estación de Monitoreo'}
                </h4>
              </div>
              <button
                onClick={handleCancelarEstacion}
                className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* Formulario */}
            <form onSubmit={handleGuardarEstacion} className="flex-grow overflow-y-auto p-unit-lg space-y-4">
              
              {/* Nombre de la estación */}
              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Nombre de la Estación</label>
                <input 
                  type="text" 
                  value={formNombre} 
                  onChange={(e) => setFormNombre(e.target.value)}
                  placeholder="Ej. Bahía de Cartagena - Sector Centro"
                  required
                  className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-body-md outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Categoría y código oficial EPA */}
              {!editingEstacion && (
                <div className="p-4 rounded-xl bg-primary/5 border border-primary/20 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs uppercase font-bold text-primary">Categoría de Estación</label>
                      <select
                        value={formCategoria}
                        onChange={(e) => setFormCategoria(e.target.value as StationCategory)}
                        className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
                      >
                        {(Object.keys(STATION_CATEGORY_META) as StationCategory[]).map(cat => (
                          <option key={cat} value={cat}>
                            {STATION_CATEGORY_META[cat].shortLabel} — {STATION_CATEGORY_META[cat].patternHint}
                          </option>
                        ))}
                      </select>
                    </div>

                    {formCategoria === 'cartagena_localidad' && (
                      <div className="space-y-1">
                        <label className="text-xs uppercase font-bold text-primary">Localidad Cartagena</label>
                        <select
                          value={formLocalityNumber}
                          onChange={(e) => setFormLocalityNumber(Number(e.target.value))}
                          className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
                        >
                          {CARTAGENA_LOCALIDADES.map(loc => (
                            <option key={loc.number} value={loc.number}>{loc.name}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {(formCategoria === 'cliente_externo' || formCategoria === 'cliente_interno') && (
                      <div className="space-y-1">
                        <label className="text-xs uppercase font-bold text-primary">Consecutivo de Cliente (001–999)</label>
                        <input
                          type="number"
                          min={1}
                          max={999}
                          value={formClientConsecutive}
                          onChange={(e) => setFormClientConsecutive(Math.max(1, Math.min(999, Number(e.target.value) || 1)))}
                          className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-sm font-mono outline-none focus:ring-2 focus:ring-primary"
                        />
                      </div>
                    )}

                    {formCategoria === 'prueba_evaluacion' && (
                      <div className="space-y-1">
                        <label className="text-xs uppercase font-bold text-primary">Programa Evaluación (PICCAP)</label>
                        <div className="bg-white border border-outline-variant rounded-xl px-3 py-2 text-xs text-on-surface-variant">
                          Formato <span className="font-mono font-bold text-primary">EST-PE-YY-XXX</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <span className="text-on-surface-variant font-medium">Vista previa del código asignado:</span>
                    <span className="font-mono font-bold text-primary bg-white px-2.5 py-1 rounded-lg border border-primary/30">
                      {(() => {
                        const codes = estaciones.map(s => s.codigo_estacion)
                        const now = new Date()
                        if (formCategoria === 'cartagena_localidad') {
                          const seq = getNextStationConsecutive(codes, { category: 'cartagena_localidad', localityNumber: formLocalityNumber, date: now })
                          return generateStationCode({ category: 'cartagena_localidad', localityNumber: formLocalityNumber, stationConsecutive: seq, date: now })
                        }
                        if (formCategoria === 'cliente_externo' || formCategoria === 'cliente_interno') {
                          const seq = getNextStationConsecutive(codes, { category: formCategoria, clientConsecutive: formClientConsecutive, date: now })
                          return generateStationCode({ category: formCategoria, clientConsecutive: formClientConsecutive, stationConsecutive: seq, date: now })
                        }
                        const seq = getNextStationConsecutive(codes, { category: 'prueba_evaluacion', date: now })
                        return generateStationCode({ category: 'prueba_evaluacion', testConsecutive: seq, date: now })
                      })()}
                    </span>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Zona / Cuerpo de Agua (Opcional)</label>
                <input
                  type="text"
                  value={formZona}
                  onChange={(e) => setFormZona(e.target.value)}
                  placeholder="Ej. Localidad 2 • Zona Norte / Cuerpo Estuarino"
                  className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-body-md outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Código Único (Solo visible y editable en Edición) */}
              {editingEstacion && (
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Código de Estación (Único)</label>
                  <input 
                    type="text" 
                    value={editingEstacion.codigo_estacion}
                    disabled
                    className="w-full bg-surface-container-low border border-outline-variant rounded-xl px-4 py-2.5 text-body-md outline-none font-bold font-mono text-primary"
                  />
                  <p className="text-[10px] text-on-surface-variant">El código de la estación es inmutable para asegurar la trazabilidad histórica de las muestras asociadas.</p>
                </div>
              )}

              {/* Mapa para seleccionar ubicación */}
              <div className="space-y-1 pb-2">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Ubicación en el Mapa</label>
                <LocationPickerMap 
                  initialLat={parseFloat(formLatitud)} 
                  initialLng={parseFloat(formLongitud)} 
                  onChange={(lat, lng) => {
                    setFormLatitud(lat.toFixed(6))
                    setFormLongitud(lng.toFixed(6))
                  }}
                />
              </div>

              {/* Grid para Coordenadas GPS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Latitud */}
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Latitud GPS</label>
                  <input 
                    type="number" 
                    step="any"
                    value={formLatitud} 
                    onChange={(e) => setFormLatitud(e.target.value)}
                    placeholder="Ej. 10.3958"
                    required
                    className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-body-md outline-none focus:ring-2 focus:ring-primary font-bold font-mono"
                  />
                </div>
                {/* Longitud */}
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Longitud GPS</label>
                  <input 
                    type="number" 
                    step="any"
                    value={formLongitud} 
                    onChange={(e) => setFormLongitud(e.target.value)}
                    placeholder="Ej. -75.5342"
                    required
                    className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-body-md outline-none focus:ring-2 focus:ring-primary font-bold font-mono"
                  />
                </div>
              </div>

              {/* Matriz de Monitoreo */}
              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Matriz de Monitoreo</label>
                <div className="relative">
                  <select 
                    value={formTipoMatriz} 
                    onChange={(e) => setFormTipoMatriz(e.target.value)}
                    required
                    className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-body-md outline-none focus:ring-2 focus:ring-primary appearance-none cursor-pointer"
                  >
                    <option value="" disabled hidden>Seleccione la matriz...</option>
                    <option value="Agua Superficial">Agua Superficial</option>
                    <option value="Agua Industrial">Agua Industrial</option>
                    <option value="Vertimiento">Vertimiento</option>
                    <option value="Agua Potable">Agua Potable</option>
                    <option value="Lodo">Lodo</option>
                    <option value="Alimento / Fruta">Alimento / Fruta</option>
                    {formTipoMatriz && !["Agua Superficial", "Agua Industrial", "Vertimiento", "Agua Potable", "Lodo", "Alimento / Fruta"].includes(formTipoMatriz) && (
                      <option value={formTipoMatriz}>{formTipoMatriz}</option>
                    )}
                  </select>
                  <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">arrow_drop_down</span>
                </div>
              </div>

              {/* Fotografías (Max 5) */}
              <div className="space-y-2">
                <label className="text-xs uppercase font-bold text-on-surface-variant block">Fotografías Anexadas (Máximo 5)</label>
                
                {/* Cargador */}
                {formFotos.length < 5 && (
                  <div className="border-2 border-dashed border-outline-variant/60 hover:border-primary rounded-xl p-4 text-center cursor-pointer relative bg-surface-container-low/40">
                    <input 
                      type="file" 
                      accept="image/*" 
                      multiple
                      onChange={handleFileChange}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                    <span className="material-symbols-outlined text-[32px] text-primary/70 mb-1">upload_file</span>
                    <p className="text-xs font-bold text-on-surface">Haz clic o arrastra fotos aquí</p>
                    <p className="text-[10px] text-on-surface-variant mt-0.5">Permite subir {5 - formFotos.length} fotos más</p>
                  </div>
                )}

                {/* Previsualización en el formulario */}
                {formFotos.length > 0 && (
                  <div className="flex flex-wrap gap-3 pt-2">
                    {formFotos.map((foto, idx) => (
                      <div key={idx} className="relative w-16 h-16 rounded-lg overflow-hidden border border-outline-variant shadow">
                        <img src={foto} alt="" className="w-full h-full object-cover" />
                        <button 
                          type="button"
                          onClick={() => handleEliminarFotoForm(idx)}
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-status-error text-white flex items-center justify-center cursor-pointer shadow hover:bg-red-700 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[10px] font-bold">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Botones de Acción */}
              <div className="pt-4 border-t border-outline-variant flex justify-end gap-3">
                <button
                  type="button"
                  onClick={handleCancelarEstacion}
                  className="px-5 py-3 border border-outline-variant hover:bg-surface-container text-on-surface-variant font-bold text-body-md rounded-full active:scale-[0.98] transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="bg-primary hover:bg-primary-container text-on-primary text-sm font-bold px-6 py-2.5 rounded-xl cursor-pointer flex items-center gap-1.5 transition-all shadow-md active:scale-95 disabled:opacity-50"
                >
                  {isSubmitting ? 'Guardando...' : 'Guardar Estación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE ELIMINACIÓN CON MOTIVO */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-unit-md animate-fade-in">
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col">
            <div className="p-unit-md bg-error/10 border-b border-error/20 flex justify-between items-center">
              <div className="flex items-center gap-unit-sm">
                <span className="material-symbols-outlined text-error">warning</span>
                <h4 className="font-bold text-error">Confirmar Eliminación</h4>
              </div>
              <button 
                onClick={() => setDeleteModal({ isOpen: false, id: '', motivo: '' })}
                className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-unit-lg space-y-4">
              <p className="text-body-md text-on-surface">
                ¿Está seguro que desea eliminar permanentemente esta estación de monitoreo? Esta acción no se puede deshacer. (No se puede eliminar si tiene muestras asociadas).
              </p>
              <div className="space-y-1.5">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Motivo de eliminación (obligatorio)*</label>
                <textarea 
                  value={deleteModal.motivo} 
                  onChange={(e) => setDeleteModal(prev => ({ ...prev, motivo: e.target.value }))}
                  placeholder="Escriba la razón de la eliminación para la auditoría (ISO 17025)..."
                  required
                  rows={3}
                  className="w-full bg-white border border-outline-variant rounded-xl px-4 py-3 text-body-md outline-none focus:ring-2 focus:ring-error resize-none"
                />
              </div>

              <div className="pt-4 border-t border-outline-variant flex justify-end gap-3">
                <button 
                  type="button" 
                  onClick={() => setDeleteModal({ isOpen: false, id: '', motivo: '' })}
                  className="border border-outline-variant text-on-surface text-sm font-bold px-5 py-2.5 rounded-xl cursor-pointer hover:bg-surface-container-high transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="button" 
                  disabled={!deleteModal.motivo.trim() || isSubmitting}
                  onClick={() => confirmarEliminacion()}
                  className="bg-error hover:bg-error/90 text-on-error text-sm font-bold px-6 py-2.5 rounded-xl cursor-pointer flex items-center gap-1.5 transition-all shadow-md active:scale-95 disabled:opacity-50"
                >
                  {isSubmitting ? 'Eliminando...' : 'Eliminar Permanentemente'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
