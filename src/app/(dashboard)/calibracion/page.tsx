'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { useRoleContext } from '@/contexts/UserRoleContext'
import { 
  getEquipos, 
  crearEquipo, 
  actualizarEquipo, 
  eliminarEquipo,
  EquipoCalibracion,
  ProveedorCalibracion,
  getProveedores,
  crearProveedor,
  eliminarProveedor,
  getStorageUsage
} from './actions'
import LimsCrudModule from '@/components/LimsCrudModule'

export default function CalibracionPage() {
  const [equipos, setEquipos] = useState<EquipoCalibracion[]>([])
  const [selectedEquipo, setSelectedEquipo] = useState<EquipoCalibracion | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Sub-pestañas
  const [activeSubTab, setActiveSubTab] = useState<'equipos' | 'proveedores' | 'servicios' | 'temperaturas'>('equipos')

  // Estado Proveedores
  const [proveedores, setProveedores] = useState<ProveedorCalibracion[]>([])
  const [proveedorModalOpen, setProveedorModalOpen] = useState(false)
  const [formProvNombre, setFormProvNombre] = useState('')
  const [formProvNit, setFormProvNit] = useState('')
  const [formProvContacto, setFormProvContacto] = useState('')
  const [formProvTelefono, setFormProvTelefono] = useState('')
  const [formProvEmail, setFormProvEmail] = useState('')

  // Roles y acceso
  const { effectiveRole: userRole } = useRoleContext()
  const [authLoading, setAuthLoading] = useState(true)
  const [accesoDenegado, setAccesoDenegado] = useState(false)

  // Modales
  const [modalOpen, setModalOpen] = useState(false)
  const [editingEquipo, setEditingEquipo] = useState<EquipoCalibracion | null>(null)

  // Campos de formulario equipo
  const [formCodigo, setFormCodigo] = useState('')
  const [formNombre, setFormNombre] = useState('')
  const [formTipo, setFormTipo] = useState('')
  const [formMarca, setFormMarca] = useState('')
  const [formModelo, setFormModelo] = useState('')
  const [formEquipoMatrix, setFormEquipoMatrix] = useState('NO TIENE EQUIPO MATRIX')
  const [formCaracteristicas, setFormCaracteristicas] = useState('')
  const [formEstado, setFormEstado] = useState<'calibrado' | 'vencido' | 'mantenimiento' | 'no_calibrado' | 'no_requiere' | 'dar_de_baja'>('calibrado')
  const [formUltimaCalibracion, setFormUltimaCalibracion] = useState('')
  const [formFrecuencia, setFormFrecuencia] = useState<number>(12)
  const [formFotos, setFormFotos] = useState<string[]>([])
  const [formFotosFiles, setFormFotosFiles] = useState<File[]>([])
  const [formCertificadoCalibracionFile, setFormCertificadoCalibracionFile] = useState<File | null>(null)
  const [formCertificadoCalidadFile, setFormCertificadoCalidadFile] = useState<File | null>(null)
  const [previewType, setPreviewType] = useState<'pdf' | 'image'>('pdf') 

  const [formProveedorCompra, setFormProveedorCompra] = useState('')
  const [formProveedorCalibracion, setFormProveedorCalibracion] = useState('')

  const [formCertificadoCalibracion, setFormCertificadoCalibracion] = useState('')
  const [formCertificadoCalibracionNombre, setFormCertificadoCalibracionNombre] = useState('')
  const [formCertificadoCalidad, setFormCertificadoCalidad] = useState('')
  const [formCertificadoCalidadNombre, setFormCertificadoCalidadNombre] = useState('')

  // Modal para visor PDF
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null)
  const [pdfPreviewTitle, setPdfPreviewTitle] = useState('')

  // Dropdown de marcas, modelos y equipos matrix
  const [showMarcaDropdown, setShowMarcaDropdown] = useState(false)
  const [showModeloDropdown, setShowModeloDropdown] = useState(false)
  const [showEquipoMatrixDropdown, setShowEquipoMatrixDropdown] = useState(false)

  // Visor de imágenes
  const [activePhotoIndex, setActivePhotoIndex] = useState(0)
  const [storageMb, setStorageMb] = useState<number | null>(null)

  useEffect(() => {
    const allowedRoles = ['admin', 'director', 'coordinador', 'lider']
    if (!allowedRoles.includes(userRole)) {
      setAccesoDenegado(true)
    } else {
      setAccesoDenegado(false)
    }
    setAuthLoading(false)
  }, [userRole])

  // Sincronización automática de pestañas desde la URL (?tab=...) o buscador global
  useEffect(() => {
    const syncTab = () => {
      if (typeof window === 'undefined') return
      const tab = new URLSearchParams(window.location.search).get('tab')
      if (tab && ['equipos', 'proveedores', 'servicios', 'temperaturas'].includes(tab)) {
        setActiveSubTab(tab as any)
      }
    }
    syncTab()
    window.addEventListener('popstate', syncTab)
    const onCustom = (e: any) => {
      if (e.detail?.tab && ['equipos', 'proveedores', 'servicios', 'temperaturas'].includes(e.detail.tab)) {
        setActiveSubTab(e.detail.tab)
      }
    }
    window.addEventListener('lims:tab-change', onCustom)
    return () => {
      window.removeEventListener('popstate', syncTab)
      window.removeEventListener('lims:tab-change', onCustom)
    }
  }, [])

  async function cargarDatos() {
    setLoading(true)
    setError(null)
    try {
      const data = await getEquipos()
      setEquipos(data)
      const provs = await getProveedores()
      setProveedores(provs)
      
      const storageRes = await getStorageUsage()
      if (storageRes.success && storageRes.sizeMb !== undefined) {
        setStorageMb(storageRes.sizeMb)
      }
      
      if (selectedEquipo) {
        const actualizada = data.find(e => e.id === selectedEquipo.id)
        if (actualizada) {
          setSelectedEquipo(actualizada)
        }
      }
    } catch (err: any) {
      console.error(err)
      setError('Error al conectar con la base de datos.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!authLoading && !accesoDenegado) {
      cargarDatos()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, accesoDenegado])

  function handleAbrirCrear() {
    setEditingEquipo(null)
    setFormCodigo('')
    setFormNombre('')
    setFormTipo('')
    setFormMarca('')
    setFormModelo('')
    setFormEquipoMatrix('NO TIENE EQUIPO MATRIX')
    setFormCaracteristicas('')
    setFormEstado('calibrado')
    setFormUltimaCalibracion('')
    setFormFrecuencia(12)
    setFormFotos([])
    setFormFotosFiles([])
    setFormCertificadoCalibracionFile(null)
    setFormCertificadoCalidadFile(null)
    setFormProveedorCompra('')
    setFormProveedorCalibracion('')
    setFormCertificadoCalibracion('')
    setFormCertificadoCalibracionNombre('')
    setFormCertificadoCalidad('')
    setFormCertificadoCalidadNombre('')
    setModalOpen(true)
  }

  function handleAbrirEditar(eq: EquipoCalibracion, e: React.MouseEvent) {
    e.stopPropagation()
    setEditingEquipo(eq)
    setFormCodigo(eq.codigo_interno)
    setFormNombre(eq.nombre)
    setFormTipo(eq.tipo || '')
    setFormMarca(eq.marca || '')
    setFormModelo(eq.modelo || '')
    setFormEquipoMatrix(eq.equipo_matrix || 'NO TIENE EQUIPO MATRIX')
    setFormCaracteristicas(eq.caracteristicas || '')
    setFormEstado(eq.estado_calibracion)
    setFormUltimaCalibracion(eq.ultima_calibracion ? eq.ultima_calibracion.split('T')[0] : '')
    setFormFrecuencia(eq.frecuencia_meses || 12)
    setFormFotos(eq.fotos || [])
    setFormFotosFiles([])
    setFormCertificadoCalibracionFile(null)
    setFormCertificadoCalidadFile(null)
    setFormProveedorCompra(eq.proveedor_compra || '')
    setFormProveedorCalibracion(eq.proveedor_calibracion || '')
    setFormCertificadoCalibracion(eq.certificado_calibracion || '')
    setFormCertificadoCalibracionNombre(eq.certificado_calibracion ? 'Certificado_Calibracion_Cargado.pdf' : '')
    setFormCertificadoCalidad(eq.certificado_calidad || '')
    setFormCertificadoCalidadNombre(eq.certificado_calidad ? 'Certificado_Calidad_Cargado.pdf' : '')
    setModalOpen(true)
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files) return
    const files = Array.from(e.target.files)
    
    const cupoDisponible = 5 - formFotos.length
    const filesToProcess = files.slice(0, cupoDisponible)

    if (files.length > cupoDisponible) {
      alert('Solo se permite un máximo de 5 fotografías por equipo.')
    }

    filesToProcess.forEach(file => {
      const reader = new FileReader()
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setFormFotos(prev => [...prev, reader.result as string])
          setFormFotosFiles(prev => [...prev, file])
        }
      }
      reader.readAsDataURL(file)
    })
  }

  function handlePdfChange(e: React.ChangeEvent<HTMLInputElement>, target: 'calibracion' | 'calidad') {
    if (!e.target.files || e.target.files.length === 0) return
    const file = e.target.files[0]
    if (file.type !== 'application/pdf') {
      alert('Solo se permiten archivos en formato PDF.')
      return
    }

    const reader = new FileReader()
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        if (target === 'calibracion') {
          setFormCertificadoCalibracion(reader.result)
          setFormCertificadoCalibracionNombre(file.name)
          setFormCertificadoCalibracionFile(file)
        } else {
          setFormCertificadoCalidad(reader.result)
          setFormCertificadoCalidadNombre(file.name)
          setFormCertificadoCalidadFile(file)
        }
      }
    }
    reader.readAsDataURL(file)
  }

  function handleEliminarFotoForm(index: number) {
    setFormFotos(prev => prev.filter((_, i) => i !== index))
  }

  function handleCancelarEquipo() {
    if (confirm('¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.')) {
      setModalOpen(false)
    }
  }

  async function handleGuardarEquipo(e: React.FormEvent) {
    e.preventDefault()
    if (!formNombre) {
      alert('El nombre del equipo es obligatorio.')
      return
    }

    if (formEstado === 'calibrado' && !formUltimaCalibracion) {
      alert('Debes indicar la fecha de la última calibración para equipos calibrados.')
      return
    }

    if (!confirm('¿Está seguro de que desea guardar la información registrada?')) {
      return
    }

    setIsSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('codigo_interno', formCodigo)
      formData.append('nombre', formNombre)
      formData.append('tipo', formTipo)
      if (formMarca) formData.append('marca', formMarca)
      if (formModelo) formData.append('modelo', formModelo)
      if (formEquipoMatrix) formData.append('equipo_matrix', formEquipoMatrix)
      if (formCaracteristicas) formData.append('caracteristicas', formCaracteristicas)
      formData.append('estado_calibracion', formEstado)
      if (formUltimaCalibracion) formData.append('ultima_calibracion', formUltimaCalibracion)
      formData.append('frecuencia_meses', formFrecuencia.toString())
      if (formProveedorCompra) formData.append('proveedor_compra', formProveedorCompra)
      if (formProveedorCalibracion) formData.append('proveedor_calibracion', formProveedorCalibracion)
      
      // Existing photos tracking
      if (editingEquipo && formFotos.length > 0) {
        let existingIndex = 0;
        formFotos.forEach((f, index) => {
          if (f.startsWith('http')) {
            formData.append(`existing_foto_url_${existingIndex}`, f)
            existingIndex++
          }
        })
      }

      formFotosFiles.forEach((file, index) => {
        formData.append(`foto_${index}`, file)
      })

      if (formCertificadoCalibracionFile) {
        formData.append('certificado_calibracion', formCertificadoCalibracionFile)
      } else if (editingEquipo && formCertificadoCalibracion && formCertificadoCalibracion.startsWith('http')) {
        formData.append('existing_cert_calibracion', formCertificadoCalibracion)
      }

      if (formCertificadoCalidadFile) {
        formData.append('certificado_calidad', formCertificadoCalidadFile)
      } else if (editingEquipo && formCertificadoCalidad && formCertificadoCalidad.startsWith('http')) {
        formData.append('existing_cert_calidad', formCertificadoCalidad)
      }

      if (editingEquipo) {
        const res = await actualizarEquipo(String(editingEquipo.id), formData)
        if (res.success) {
          setModalOpen(false)
          await cargarDatos()
        } else {
          alert('Error al actualizar: ' + res.error)
        }
      } else {
        const res = await crearEquipo(formData)
        if (res.success) {
          setModalOpen(false)
          await cargarDatos()
        } else {
          alert('Error al crear: ' + res.error)
        }
      }
    } catch (err: any) {
      alert('Excepción: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Manejadores Proveedores
  function handleAbrirCrearProveedor() {
    setFormProvNombre('')
    setFormProvNit('')
    setFormProvContacto('')
    setFormProvTelefono('')
    setFormProvEmail('')
    setProveedorModalOpen(true)
  }

  function handleCancelarProveedor() {
    if (confirm('¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.')) {
      setProveedorModalOpen(false)
    }
  }

  async function handleGuardarProveedor(e: React.FormEvent) {
    e.preventDefault()
    if (!formProvNombre) {
      alert('El nombre del proveedor es obligatorio.')
      return
    }

    if (!confirm('¿Está seguro de que desea guardar la información registrada?')) {
      return
    }

    setIsSubmitting(true)
    try {
      const res = await crearProveedor({
        nombre: formProvNombre,
        nit_o_registro: formProvNit || null,
        contacto: formProvContacto || null,
        telefono: formProvTelefono || null,
        email: formProvEmail || null
      })
      if (res.success) {
        setProveedorModalOpen(false)
        await cargarDatos()
      } else {
        alert('Error al crear proveedor: ' + res.error)
      }
    } catch (err: any) {
      alert('Error: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleEliminarProveedor(id: string, e: React.MouseEvent) {
    e.stopPropagation()
    const motivo = prompt('Por favor, ingresa el motivo de la eliminación (Requerido para auditoría):')
    if (!motivo) return
    if (!confirm('¿Estás seguro de eliminar este proveedor?')) return
    try {
      const res = await eliminarProveedor(id, motivo)
      if (res.success) {
        await cargarDatos()
      } else {
        alert('Error al eliminar: ' + res.error)
      }
    } catch (err: any) {
      alert('Error: ' + err.message)
    }
  }

  // Previsualizador de PDF (Crea un Blob a partir del Base64 y abre en una ventana nueva)
  function handlePrevisualizar(data: string, titulo: string, type: 'pdf' | 'image') {
    try {
      setPreviewType(type)
      if (data.startsWith('http')) {
        setPdfPreviewTitle(titulo)
        setPdfPreviewUrl(data)
        return
      }

      const parts = data.split(';base64,')
      const contentType = parts[0].split(':')[1] || (type === 'pdf' ? 'application/pdf' : 'image/jpeg')
      const raw = window.atob(parts[1])
      const rawLength = raw.length
      const uInt8Array = new Uint8Array(rawLength)

      for (let i = 0; i < rawLength; ++i) {
        uInt8Array[i] = raw.charCodeAt(i)
      }

      const blob = new Blob([uInt8Array], { type: contentType })
      const blobUrl = URL.createObjectURL(blob)
      
      setPdfPreviewTitle(titulo)
      setPdfPreviewUrl(blobUrl)
    } catch (err: any) {
      alert('Error al abrir el previsualizador: ' + err.message)
    }
  }

  // Cálculos de colores
  const getEstadoColor = (estado: string) => {
    switch(estado) {
      case 'calibrado': return 'bg-status-success/10 text-status-success border-status-success'
      case 'vencido': return 'bg-error-container text-on-error-container border-error animate-pulse'
      case 'mantenimiento': return 'bg-status-warning/10 text-status-warning border-status-warning'
      case 'no_calibrado': return 'bg-error/10 text-error border-error/20'
      case 'no_requiere': return 'bg-primary/10 text-primary border-primary/20'
      default: return 'bg-surface-container text-on-surface'
    }
  }

  const formatEstadoText = (estado: string) => {
    switch(estado) {
      case 'calibrado': return 'Calibrado'
      case 'vencido': return 'Vencido'
      case 'mantenimiento': return 'En Mantenimiento'
      case 'no_calibrado': return 'No Calibrado'
      case 'no_requiere': return 'No Requiere Calibración'
      default: return estado
    }
  }

  const formatDateDDMMYY = (dateString: string | null | undefined) => {
    if (!dateString) return 'N/A'
    if (dateString === 'No Aplica') return 'No Aplica'
    
    // Evitar desfase de zona horaria extrayendo las partes directamente
    const datePart = dateString.split('T')[0]
    const parts = datePart.split('-')
    if (parts.length === 3) {
      const yy = parts[0].slice(-2)
      const mm = parts[1]
      const dd = parts[2]
      return `${dd}-${mm}-${yy}`
    }

    // Fallback por si acaso
    const d = new Date(dateString)
    if (isNaN(d.getTime())) return dateString
    const dd = String(d.getDate()).padStart(2, '0')
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const yy = String(d.getFullYear()).slice(-2)
    return `${dd}-${mm}-${yy}`
  }

  if (authLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (accesoDenegado) {
    return (
      <div className="flex flex-col h-full items-center justify-center p-8 text-center animate-fade-in">
        <span className="material-symbols-outlined text-[80px] text-error mb-4">gpp_bad</span>
        <h1 className="text-display-sm font-black text-on-surface mb-2">Acceso Denegado</h1>
        <p className="text-body-lg text-on-surface-variant max-w-md">
          El módulo de Calibración contiene información sensible sobre instrumentos normados por la ISO 17025. Solo los roles Administrador y Líder tienen permiso para acceder a esta área.
        </p>
      </div>
    )
  }

  // Extract unique brands/models from loaded equipos
  const marcasUnicas = Array.from(new Set(equipos.map(e => e.marca).filter(Boolean))) as string[]
  const modelosUnicos = Array.from(new Set(equipos.map(e => e.modelo).filter(Boolean))) as string[]
  const equiposMatrixUnicos = Array.from(new Set(equipos.map(e => e.equipo_matrix).filter(Boolean))) as string[]

  return (
    <div className="flex flex-col h-full space-y-unit-md animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-headline-md font-bold text-on-surface">Módulo de Equipos y Calibración</h1>
          <p className="text-body-md text-on-surface-variant mt-1">
            Gestión de equipos, instrumentos y sus fechas de certificación (ISO 17025:2017).
          </p>
        </div>
        
        {activeSubTab === 'equipos' ? (
          <button 
            onClick={handleAbrirCrear}
            className="bg-primary hover:bg-primary-container text-on-primary font-bold px-5 py-2.5 rounded-xl transition-colors shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined">add</span>
            Registrar Equipo / Instrumento
          </button>
        ) : (
          <button 
            onClick={handleAbrirCrearProveedor}
            className="bg-primary hover:bg-primary-container text-on-primary font-bold px-5 py-2.5 rounded-xl transition-colors shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined">add</span>
            Nuevo Proveedor
          </button>
        )}
      </div>

      {/* Selectores de Pestañas (Tabs) */}
      <div className="flex border-b border-outline-variant">
        <button
          onClick={() => {
            setActiveSubTab('equipos')
            setError(null)
          }}
          className={`flex items-center gap-2 px-6 py-3 font-bold text-body-md border-b-2 transition-all cursor-pointer ${
            activeSubTab === 'equipos'
              ? 'border-primary text-primary bg-primary/5'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">precision_manufacturing</span>
          Equipos e Instrumentos
        </button>
        <button
          onClick={() => {
            setActiveSubTab('proveedores')
            setError(null)
          }}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-sm border-b-2 transition-all cursor-pointer ${
            activeSubTab === 'proveedores'
              ? 'border-primary text-primary bg-primary/5'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">handshake</span>
          Proveedores Equipos y Calibración
        </button>
        <button
          onClick={() => {
            setActiveSubTab('servicios')
            setError(null)
          }}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-sm border-b-2 transition-all cursor-pointer ${
            activeSubTab === 'servicios'
              ? 'border-primary text-primary bg-primary/5'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">calendar_month</span>
          Programar/Cerrar Servicio, Cronograma Mant. y Ficha Equipo
        </button>
        <button
          onClick={() => {
            setActiveSubTab('temperaturas')
            setError(null)
          }}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-sm border-b-2 transition-all cursor-pointer ${
            activeSubTab === 'temperaturas'
              ? 'border-primary text-primary bg-primary/5'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">device_thermostat</span>
          Tolerancia de T., Inventario y Control Metrológico
        </button>
      </div>

      {activeSubTab === 'equipos' ? (
        <div className="flex flex-col lg:flex-row gap-unit-md flex-grow min-h-0">
          {/* Lista de Equipos */}
          <div className="lg:w-2/3 flex flex-col bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden">
            <div className="p-unit-md border-b border-outline-variant bg-surface-container-low flex justify-between items-center">
              <h3 className="font-bold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">precision_manufacturing</span>
                Inventario de Equipos e Instrumentos
              </h3>
              <span className="text-label-sm font-bold bg-primary/10 text-primary px-3 py-1 rounded-full">
                {equipos.length} Registrados
              </span>
            </div>

            <div className="flex-grow overflow-y-auto p-unit-md space-y-3">
              {loading ? (
                <p className="text-center text-on-surface-variant py-8">Cargando inventario...</p>
              ) : equipos.length === 0 ? (
                <div className="text-center py-12 opacity-60">
                  <span className="material-symbols-outlined text-[48px] mb-2">inventory_2</span>
                  <p>No hay equipos registrados aún.</p>
                </div>
              ) : (
                equipos.map((eq) => {
                  let diasBadge = null;
                  
                  if (eq.estado_calibracion === 'no_calibrado') {
                    const ingreso = new Date(eq.fecha_ingreso || eq.created_at)
                    const hoy = new Date()
                    const diffTime = Math.max(0, hoy.getTime() - ingreso.getTime())
                    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
                    
                    diasBadge = (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-error/10 text-error border-error/20">
                        {diffDays} d en Uso
                      </span>
                    )
                  } else if (eq.proxima_calibracion && eq.estado_calibracion !== 'no_requiere') {
                    const prox = new Date(eq.proxima_calibracion)
                    const hoy = new Date()
                    const diffTime = Math.max(0, prox.getTime() - hoy.getTime())
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
                    
                    let colorClass = 'bg-status-success/10 text-status-success border-status-success'
                    if (diffDays <= 7) colorClass = 'bg-error-container text-on-error-container border-error'
                    else if (diffDays <= 30) colorClass = 'bg-status-warning/10 text-status-warning border-status-warning'
                    
                    diasBadge = (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${colorClass}`}>
                        Vence en {diffDays} d
                      </span>
                    )
                  }

                  return (
                  <div 
                    key={eq.id}
                    onClick={() => { setSelectedEquipo(eq); setActivePhotoIndex(0); }}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border transition-all cursor-pointer ${
                      selectedEquipo?.id === eq.id 
                        ? 'bg-primary-container/20 border-primary shadow-sm' 
                        : 'bg-white border-outline-variant hover:border-outline hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-surface-container flex items-center justify-center rounded-lg border border-outline-variant/50 shrink-0 overflow-hidden">
                        {eq.fotos && eq.fotos.length > 0 ? (
                          <img src={eq.fotos[0]} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="material-symbols-outlined text-on-surface-variant opacity-50">build</span>
                        )}
                      </div>
                      <div>
                        <h4 className="font-bold text-body-lg text-on-surface leading-tight">{eq.nombre}</h4>
                        <div className="flex items-center flex-wrap gap-2 mt-1">
                          <span className="text-[10px] font-mono bg-surface-container-high px-1.5 py-0.5 rounded text-on-surface-variant border border-outline-variant">
                            {eq.codigo_interno || 'N/A'}
                          </span>
                          {eq.codigo_calibracion && (
                            <span className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-200">
                              {eq.codigo_calibracion}
                            </span>
                          )}
                          <span className="text-xs text-on-surface-variant truncate max-w-[150px]">Mod: {eq.modelo || 'N/A'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 sm:mt-0 flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
                      <div className="flex flex-col items-start sm:items-end gap-1">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ${getEstadoColor(eq.estado_calibracion)}`}>
                          {formatEstadoText(eq.estado_calibracion)}
                        </span>
                        {diasBadge}
                        {eq.proxima_calibracion && eq.estado_calibracion !== 'no_calibrado' && !diasBadge && (
                          <span className="text-[10px] text-on-surface-variant mt-1">
                            Próx: {formatDateDDMMYY(eq.proxima_calibracion)}
                          </span>
                        )}
                      </div>
                      <button 
                        onClick={(e) => handleAbrirEditar(eq, e)}
                        className="p-2 text-on-surface-variant hover:bg-surface-container-high rounded-full transition-colors shrink-0 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                      </button>
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Panel de Detalles */}
          <div className="lg:w-1/3 flex flex-col bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden animate-fade-in">
            <div className="p-unit-md border-b border-outline-variant bg-surface-container-low">
              <h3 className="font-bold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">info</span>
                Detalles del Equipo / Instrumento
              </h3>
            </div>

            {!selectedEquipo ? (
              <div className="flex-grow flex flex-col items-center justify-center text-center p-unit-lg gap-unit-sm opacity-60">
                <span className="material-symbols-outlined text-[64px] text-outline-variant">touch_app</span>
                <p className="text-body-sm font-medium text-on-surface-variant max-w-xs">Selecciona un equipo de la lista para ver su información, características y certificados.</p>
              </div>
            ) : (
              <div className="flex-grow flex flex-col p-unit-md overflow-y-auto">
                <div className="flex justify-between items-start mb-4 gap-4">
                  <div className="flex-1 pr-2">
                    <h3 className="text-xl font-bold text-on-surface mb-1 leading-tight">
                      {selectedEquipo.nombre}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <p className="text-sm font-mono text-on-surface-variant">{selectedEquipo.codigo_interno}</p>
                      {selectedEquipo.codigo_calibracion && (
                        <span className="text-xs font-mono font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-200">
                          {selectedEquipo.codigo_calibracion}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full border text-center ${getEstadoColor(selectedEquipo.estado_calibracion)}`}>
                      {formatEstadoText(selectedEquipo.estado_calibracion).toUpperCase()}
                    </span>
                    <span className="text-xs bg-surface-container-high px-2.5 py-1 rounded-full text-on-surface-variant border border-outline-variant/30 font-bold text-center min-w-[80px]">
                      {selectedEquipo.tipo || 'Equipo'}
                    </span>
                  </div>
                </div>

                {/* Visor de Imágenes */}
                {selectedEquipo.fotos && selectedEquipo.fotos.length > 0 ? (
                  <div className="mb-4">
                    <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-outline-variant bg-surface-container-high flex items-center justify-center shadow-inner group cursor-pointer" onClick={() => handlePrevisualizar(selectedEquipo.fotos[activePhotoIndex], `Fotografía - ${selectedEquipo.codigo_interno}`, 'image')}>
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all z-10 flex items-center justify-center">
                        <span className="material-symbols-outlined text-white opacity-0 group-hover:opacity-100 text-3xl drop-shadow-md">zoom_in</span>
                      </div>
                      <img 
                        src={selectedEquipo.fotos[activePhotoIndex]} 
                        alt="" 
                        className="w-full h-full object-cover"
                      />
                      {selectedEquipo.fotos.length > 1 && (
                        <>
                          <button onClick={() => setActivePhotoIndex(p => (p === 0 ? selectedEquipo.fotos.length - 1 : p - 1))} className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center shadow cursor-pointer"><span className="material-symbols-outlined text-sm">arrow_back_ios</span></button>
                          <button onClick={() => setActivePhotoIndex(p => (p === selectedEquipo.fotos.length - 1 ? 0 : p + 1))} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center shadow cursor-pointer"><span className="material-symbols-outlined text-sm">arrow_forward_ios</span></button>
                        </>
                      )}
                      <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded font-mono">
                        {activePhotoIndex + 1} / {selectedEquipo.fotos.length}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {selectedEquipo.fotos.map((foto, index) => (
                        <button key={index} onClick={() => setActivePhotoIndex(index)} className={`w-10 h-10 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${activePhotoIndex === index ? 'border-primary scale-105' : 'border-outline-variant'}`}>
                          <img src={foto} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="w-full aspect-video rounded-xl bg-surface-container flex flex-col items-center justify-center text-on-surface-variant opacity-80 mb-4 border border-dashed border-outline-variant">
                    <span className="material-symbols-outlined text-[48px] mb-2 text-outline-variant">hide_image</span>
                    <span className="text-sm font-bold">NO DISPONE DE FOTOGRAFÍA POR EL MOMENTO</span>
                  </div>
                )}

                <div className="space-y-4">
                  <div className="bg-surface-container-low p-3 rounded-xl border border-outline-variant/30 space-y-2">
                    <div className="flex justify-between border-b border-outline-variant/50 pb-1">
                      <span className="text-xs text-on-surface-variant font-bold">Cód. Calibración (CCAL)</span>
                      <span className="text-xs font-mono font-bold text-primary">{selectedEquipo.codigo_calibracion || 'Sin Asignar'}</span>
                    </div>
                    <div className="flex justify-between border-b border-outline-variant/50 pb-1">
                      <span className="text-xs text-on-surface-variant font-bold">Modelo</span>
                      <span className="text-xs font-mono">{selectedEquipo.modelo || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between border-b border-outline-variant/50 pb-1">
                      <span className="text-xs text-on-surface-variant font-bold">Frecuencia Calib.</span>
                      <span className="text-xs font-mono">{selectedEquipo.frecuencia_meses} meses</span>
                    </div>
                    <div className="flex justify-between border-b border-outline-variant/50 pb-1">
                      <span className="text-xs text-on-surface-variant font-bold">Última Calib.</span>
                      <span className="text-xs font-mono">{selectedEquipo.estado_calibracion === 'no_calibrado' ? 'No Aplica' : formatDateDDMMYY(selectedEquipo.ultima_calibracion)}</span>
                    </div>
                    <div className="flex justify-between border-b border-outline-variant/50 pb-1">
                      <span className="text-xs text-on-surface-variant font-bold">Próxima Calib.</span>
                      <span className={`text-xs font-mono font-bold ${selectedEquipo.estado_calibracion === 'vencido' ? 'text-error' : 'text-status-success'}`}>
                        {selectedEquipo.estado_calibracion === 'no_calibrado' ? 'No Aplica' : formatDateDDMMYY(selectedEquipo.proxima_calibracion)}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-outline-variant/50 pb-1">
                      <span className="text-xs text-on-surface-variant font-bold">Proveedor de Compra</span>
                      <span className="text-xs font-mono">{selectedEquipo.proveedor_compra || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between border-b border-outline-variant/50 pb-1">
                      <span className="text-xs text-on-surface-variant font-bold">Proveedor de Calibración</span>
                      <span className="text-xs font-mono">{selectedEquipo.proveedor_calibracion || 'N/A'}</span>
                    </div>
                  </div>

                  {/* Certificados (PDF) */}
                  <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant/30 space-y-3">
                    <h4 className="text-xs uppercase font-bold text-on-surface-variant flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-primary">folder_open</span>
                      Documentos y Certificados (PDF)
                    </h4>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-between p-2 bg-white rounded-lg border border-outline-variant/60 text-xs">
                        <span className="font-medium text-on-surface">Certificado Calibración</span>
                        {selectedEquipo.certificado_calibracion ? (
                          <button
                            onClick={() => handlePrevisualizar(selectedEquipo.certificado_calibracion!, `Certificado Calibración - ${selectedEquipo.codigo_interno}`, 'pdf')}
                            className="bg-primary/10 text-primary hover:bg-primary hover:text-on-primary border border-primary/20 hover:border-transparent px-2.5 py-1 rounded font-bold transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]">visibility</span>
                            Ver PDF
                          </button>
                        ) : (
                          <span className="text-on-surface-variant italic opacity-65">No anexado</span>
                        )}
                      </div>

                      <div className="flex items-center justify-between p-2 bg-white rounded-lg border border-outline-variant/60 text-xs">
                        <span className="font-medium text-on-surface">Certificado Calidad</span>
                        {selectedEquipo.certificado_calidad ? (
                          <button
                            onClick={() => handlePrevisualizar(selectedEquipo.certificado_calidad!, `Certificado Calidad - ${selectedEquipo.codigo_interno}`, 'pdf')}
                            className="bg-primary/10 text-primary hover:bg-primary hover:text-on-primary border border-primary/20 hover:border-transparent px-2.5 py-1 rounded font-bold transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]">visibility</span>
                            Ver PDF
                          </button>
                        ) : (
                          <span className="text-on-surface-variant italic opacity-65">No anexado</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs uppercase font-bold text-on-surface-variant mb-1">Características y Especificaciones</h4>
                    <div className="bg-white p-3 rounded-xl border border-outline-variant min-h-[80px] text-sm text-on-surface whitespace-pre-wrap">
                      {selectedEquipo.caracteristicas || <span className="italic opacity-50">No hay especificaciones registradas.</span>}
                    </div>
                  </div>
                </div>

              </div>
            )}
          </div>
        </div>
      ) : activeSubTab === 'proveedores' ? (
        /* Vista de Proveedores */
        <div className="flex flex-col lg:flex-row gap-unit-md flex-grow min-h-0 animate-fade-in">
          <div className="lg:w-full flex flex-col bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden">
            <div className="p-unit-md border-b border-outline-variant bg-surface-container-low flex justify-between items-center">
              <h3 className="font-bold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">handshake</span>
                Directorio de Proveedores de Calibración
              </h3>
              <span className="text-label-sm font-bold bg-primary/10 text-primary px-3 py-1 rounded-full">
                {proveedores.length} Registrados
              </span>
            </div>

            <div className="flex-grow overflow-x-auto">
              {loading ? (
                <p className="text-center text-on-surface-variant py-8">Cargando proveedores...</p>
              ) : proveedores.length === 0 ? (
                <div className="text-center py-12 opacity-60">
                  <span className="material-symbols-outlined text-[48px] mb-2">handshake</span>
                  <p>No hay proveedores registrados aún.</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-surface-container-low text-label-sm text-on-surface-variant font-bold border-b border-outline-variant">
                    <tr>
                      <th className="px-6 py-4">Nombre / Empresa</th>
                      <th className="px-6 py-4">NIT / Registro</th>
                      <th className="px-6 py-4">Contacto</th>
                      <th className="px-6 py-4">Teléfono</th>
                      <th className="px-6 py-4">Email</th>
                      <th className="px-6 py-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/30 text-body-sm text-on-surface">
                    {proveedores.map((prov) => (
                      <tr key={prov.id} className="hover:bg-surface-container-low/30 transition-colors">
                        <td className="px-6 py-4.5 font-bold text-primary">{prov.nombre}</td>
                        <td className="px-6 py-4.5 font-mono">{prov.nit_o_registro || 'N/A'}</td>
                        <td className="px-6 py-4.5">{prov.contacto || 'N/A'}</td>
                        <td className="px-6 py-4.5 font-mono">{prov.telefono || 'N/A'}</td>
                        <td className="px-6 py-4.5">{prov.email || 'N/A'}</td>
                        <td className="px-6 py-4.5 text-right">
                          <button
                            onClick={(e) => handleEliminarProveedor(prov.id, e)}
                            className="bg-error/10 hover:bg-error hover:text-on-error text-error border border-error/20 hover:border-transparent px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer"
                          >
                            Eliminar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      ) : activeSubTab === 'servicios' ? (
        <LimsCrudModule
          collectionName="equipos_servicios"
          title="Programar Servicio, Cerrar Servicio, Cronograma Mantenimiento, Programa Calibración y Ficha de Equipo"
          subtitle="Ejecución y cierre del programa anual de aseguramiento metrológico, calibraciones acreditadas ONAC y mantenimientos preventivos/correctivos"
          isoClause="ISO/IEC 17025:2017 Numeral 6.4.6 & 6.4.10"
          createButtonLabel="Programar / Cerrar Servicio Metrológico"
          fields={[
            { name: 'codigo', label: 'Código Orden Servicio', required: true, placeholder: 'Ej. SRV-2026-014' },
            { name: 'equipo_codigo', label: 'Código Interno Equipo', required: true, placeholder: 'Ej. EQP-001' },
            { name: 'equipo_nombre', label: 'Nombre del Equipo / Instrumento', required: true, placeholder: 'Ej. Balanza Analítica Mettler Toledo MS204S' },
            { name: 'tipo_servicio', label: 'Tipo de Intervención (Programa)', type: 'select', required: true, options: ['Calibración Acreditada ONAC', 'Mantenimiento Preventivo', 'Verificación Intermedia', 'Mantenimiento Correctivo', 'Calificación Operacional (OQ)'] },
            { name: 'proveedor', label: 'Proveedor / Laboratorio Metrológico', required: true, placeholder: 'Ej. Metrología Andina S.A.S. (ONAC 14-LAC-008)' },
            { name: 'fecha_ejecucion', label: 'Fecha Ejecución / Programación', type: 'date', required: true },
            { name: 'proximo_servicio', label: 'Próximo Servicio Programado', type: 'date', required: true },
            { name: 'certificado_nro', label: 'Certificado Calibración / Informe Nro.', required: true, placeholder: 'Ej. CERT-ONAC-99421' },
            { name: 'incertidumbre_declarada', label: 'Incertidumbre / Error Máximo Confirmado', required: true, placeholder: 'Ej. ± 0.0002 g (k=2) - Cumple EMP' },
            { name: 'costo_cop', label: 'Costo del Servicio (COP)', required: true, placeholder: 'Ej. $ 680,000' },
            { name: 'estado', label: 'Estado del Servicio', type: 'select', required: true, options: ['Programado', 'En Ejecución', 'Cerrado Conforme', 'Cerrado No Conforme (Fuera de Servicio)'] },
          ]}
          columns={[
            { key: 'codigo', label: 'Orden' },
            { key: 'equipo_codigo', label: 'Cód. Equipo' },
            { key: 'equipo_nombre', label: 'Equipo' },
            { key: 'tipo_servicio', label: 'Tipo de Servicio' },
            { key: 'proveedor', label: 'Proveedor' },
            { key: 'fecha_ejecucion', label: 'F. Ejecución' },
            { key: 'proximo_servicio', label: 'Próximo' },
            { key: 'certificado_nro', label: 'Certificado' },
            { key: 'incertidumbre_declarada', label: 'Confirmación ±U' },
          ]}
        />
      ) : (
        <LimsCrudModule
          collectionName="equipos_temperaturas"
          title="Tolerancia de Temperatura, Inventario Térmico y Control Metrológico Diario"
          subtitle="Monitoreo continuo de neveras de custodia (<= 4°C ± 2°C), incubadoras DBO5 (20°C ± 1°C), hornos de secado (103-105°C) y condiciones ambientales"
          isoClause="ISO/IEC 17025:2017 Numeral 6.3 & 6.4"
          statusField="cumple"
          createButtonLabel="Registrar Control de Temperatura"
          fields={[
            { name: 'codigo', label: 'Código Registro', required: true, placeholder: 'Ej. TMP-2026-089' },
            { name: 'equipo_codigo', label: 'Código Equipo Térmico / Área', required: true, placeholder: 'Ej. NEV-01' },
            { name: 'equipo_nombre', label: 'Nombre del Equipo / Área', required: true, placeholder: 'Ej. Nevera Custodia Muestras Fisicoquímicas #1' },
            { name: 'fecha', label: 'Fecha de Lectura', type: 'date', required: true },
            { name: 'turno', label: 'Turno de Verificación', type: 'select', required: true, options: ['Mañana (07:30 AM)', 'Tarde (04:30 PM)', 'Registro Continuo Datalogger'] },
            { name: 'temperatura_registrada', label: 'Temperatura Medida (°C)', required: true, placeholder: 'Ej. 3.6 °C' },
            { name: 'rango_min', label: 'Límite Mínimo Tolerancia (°C)', required: true, placeholder: 'Ej. 2.0 °C' },
            { name: 'rango_max', label: 'Límite Máximo Tolerancia (°C)', required: true, placeholder: 'Ej. 6.0 °C' },
            { name: 'humedad_relativa', label: 'Humedad Relativa (%HR)', required: true, placeholder: 'Ej. 54% HR' },
            { name: 'termometro_patron', label: 'Termómetro Patrón Verificador', required: true, placeholder: 'Ej. TP-NIST-04 (Corr. +0.05°C)' },
            { name: 'responsable', label: 'Responsable de Lectura', required: true, placeholder: 'Ej. Analista de Turno' },
            { name: 'cumple', label: 'Evaluación Tolerancia', type: 'select', required: true, options: ['Cumple Tolerancia', 'Desviación Controlada', 'Fuera de Especificación'] },
          ]}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'equipo_codigo', label: 'Cód. Equipo' },
            { key: 'equipo_nombre', label: 'Equipo / Área' },
            { key: 'fecha', label: 'Fecha' },
            { key: 'turno', label: 'Turno' },
            { key: 'temperatura_registrada', label: 'T. Medida' },
            { key: 'rango_min', label: 'Mín.' },
            { key: 'rango_max', label: 'Máx.' },
            { key: 'termometro_patron', label: 'Patrón' },
          ]}
        />
      )}

      {/* MODAL CREAR/EDITAR EQUIPO */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-unit-md">
          <div className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col max-h-[95vh] animate-scale-up">
            
            <div className="p-unit-md bg-surface-container-low border-b border-outline-variant flex justify-between items-center">
              <div className="flex items-center gap-unit-sm">
                <span className="material-symbols-outlined text-primary">precision_manufacturing</span>
                <h4 className="font-bold text-on-surface">
                  {editingEquipo ? `Editar Equipo: ${editingEquipo.codigo_interno}` : 'Registrar Nuevo Equipo / Instrumento'}
                </h4>
              </div>
              <button type="button" onClick={handleCancelarEquipo} className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full cursor-pointer"><span className="material-symbols-outlined">close</span></button>
            </div>

            <form onSubmit={handleGuardarEquipo} className="flex-grow overflow-y-auto p-unit-lg space-y-5">
              
              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-1 relative">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Nombre del Equipo/Instrumento</label>
                  <input type="text" value={formNombre} onChange={e => setFormNombre(e.target.value)} required className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary" placeholder="Ej. Espectrofotómetro UV-Vis" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Tipo</label>
                  <select value={formTipo} onChange={e => setFormTipo(e.target.value)} required className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary">
                    <option value="">-- Escoger Tipo --</option>
                    <option value="Equipo">Equipo</option>
                    <option value="Instrumento">Instrumento</option>
                  </select>
                </div>

                <div className="space-y-1 relative">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">MARCA</label>
                  <div className="relative">
                    <input 
                      type="text" 
                      value={formMarca} 
                      onChange={e => {
                        setFormMarca(e.target.value)
                        setShowMarcaDropdown(true)
                      }}
                      onFocus={() => setShowMarcaDropdown(true)}
                      onBlur={() => setTimeout(() => setShowMarcaDropdown(false), 200)}
                      className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary pr-10" 
                      placeholder="Escribe o selecciona una marca..." 
                    />
                    <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px] pointer-events-none">arrow_drop_down</span>
                  </div>
                  {showMarcaDropdown && marcasUnicas.filter(m => m.toLowerCase().includes(formMarca.toLowerCase())).length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-outline-variant rounded-xl shadow-lg z-50 max-h-40 overflow-y-auto">
                      {marcasUnicas
                        .filter(m => m.toLowerCase().includes(formMarca.toLowerCase()))
                        .map(marca => (
                          <button
                            key={marca}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              setFormMarca(marca)
                              setShowMarcaDropdown(false)
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm hover:bg-primary/10 hover:text-primary transition-colors flex items-center gap-2 border-b border-outline-variant/20 last:border-b-0"
                          >
                            <span className="material-symbols-outlined text-[16px] text-primary/60">history</span>
                            {marca}
                          </button>
                        ))
                      }
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1 relative">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">MODELO</label>
                  <div className="relative">
                    <input 
                      type="text" 
                      value={formModelo} 
                      onChange={e => {
                        setFormModelo(e.target.value)
                        setShowModeloDropdown(true)
                      }}
                      onFocus={() => setShowModeloDropdown(true)}
                      onBlur={() => setTimeout(() => setShowModeloDropdown(false), 200)}
                      className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary pr-10" 
                      placeholder="Escribe o selecciona un modelo..." 
                    />
                    <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px] pointer-events-none">arrow_drop_down</span>
                  </div>
                  {showModeloDropdown && modelosUnicos.filter(m => m.toLowerCase().includes(formModelo.toLowerCase())).length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-outline-variant rounded-xl shadow-lg z-50 max-h-40 overflow-y-auto">
                      {modelosUnicos
                        .filter(m => m.toLowerCase().includes(formModelo.toLowerCase()))
                        .map(modelo => (
                          <button
                            key={modelo}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              setFormModelo(modelo)
                              setShowModeloDropdown(false)
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm hover:bg-primary/10 hover:text-primary transition-colors flex items-center gap-2 border-b border-outline-variant/20 last:border-b-0"
                          >
                            <span className="material-symbols-outlined text-[16px] text-primary/60">history</span>
                            {modelo}
                          </button>
                        ))
                      }
                    </div>
                  )}
                </div>

                <div className="space-y-1 relative">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">EQUIPO MATRIX</label>
                  <div className="relative">
                    <input 
                      type="text" 
                      value={formEquipoMatrix} 
                      onChange={e => {
                        setFormEquipoMatrix(e.target.value)
                        setShowEquipoMatrixDropdown(true)
                      }}
                      onFocus={() => setShowEquipoMatrixDropdown(true)}
                      onBlur={() => setTimeout(() => setShowEquipoMatrixDropdown(false), 200)}
                      className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary pr-10" 
                      placeholder="Escribe o selecciona..." 
                    />
                    <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px] pointer-events-none">arrow_drop_down</span>
                  </div>
                  {showEquipoMatrixDropdown && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-outline-variant rounded-xl shadow-lg z-50 max-h-40 overflow-y-auto">
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault()
                          setFormEquipoMatrix('NO TIENE EQUIPO MATRIX')
                          setShowEquipoMatrixDropdown(false)
                        }}
                        className="w-full text-left px-4 py-2.5 text-sm hover:bg-primary/10 hover:text-primary transition-colors flex items-center gap-2 border-b border-outline-variant/20 last:border-b-0 font-bold"
                      >
                        [NO TIENE EQUIPO MATRIX]
                      </button>
                      {equiposMatrixUnicos
                        .filter(m => m.toLowerCase().includes(formEquipoMatrix.toLowerCase()) && m !== 'NO TIENE EQUIPO MATRIX')
                        .map(matrix => (
                          <button
                            key={matrix}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              setFormEquipoMatrix(matrix)
                              setShowEquipoMatrixDropdown(false)
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm hover:bg-primary/10 hover:text-primary transition-colors flex items-center gap-2 border-b border-outline-variant/20 last:border-b-0"
                          >
                            <span className="material-symbols-outlined text-[16px] text-primary/60">history</span>
                            {matrix}
                          </button>
                        ))
                      }
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Características y Especificaciones</label>
                <textarea value={formCaracteristicas} onChange={e => setFormCaracteristicas(e.target.value)} rows={2} className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary resize-none" placeholder="Rango de medición, tolerancia, ubicación física..." />
              </div>

              {/* SECCIÓN INFORMACIÓN DE CALIBRACIÓN */}
              <div className="border border-outline-variant rounded-2xl p-4 bg-surface-container-low/40 space-y-4">
                <div className="flex items-center gap-2 border-b border-outline-variant/50 pb-2">
                  <span className="material-symbols-outlined text-primary text-[20px]">verified</span>
                  <h5 className="font-bold text-sm text-on-surface">Información de Calibración</h5>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Estado Actual</label>
                    <select value={formEstado} onChange={(e: any) => setFormEstado(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2.5 text-sm outline-none">
                      <option value="calibrado">Calibrado</option>
                      <option value="no_calibrado">NO Calibrado</option>
                      <option value="no_requiere">No Requiere Calibración</option>
                      <option value="mantenimiento">En Mantenimiento</option>
                      <option value="dar_de_baja">Dar de BAJA</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Última Calibración</label>
                    <input type="date" required={formEstado === 'calibrado'} disabled={formEstado !== 'calibrado'} value={formUltimaCalibracion} onChange={e => setFormUltimaCalibracion(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2.5 text-sm outline-none disabled:opacity-50 disabled:bg-surface-container-low" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Frecuencia (Meses)</label>
                    <input type="number" min="1" max="120" disabled={!['calibrado', 'no_calibrado'].includes(formEstado)} value={formFrecuencia} onChange={e => setFormFrecuencia(Number(e.target.value))} className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2.5 text-sm outline-none font-mono disabled:opacity-50 disabled:bg-surface-container-low" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Proveedor de Compra</label>
                    <select 
                      value={formProveedorCompra} 
                      onChange={e => setFormProveedorCompra(e.target.value)} 
                      className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2.5 text-sm outline-none" 
                    >
                      <option value="">-- Seleccionar Proveedor --</option>
                      {proveedores.map(p => (
                        <option key={p.id} value={p.nombre}>{p.nombre}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Proveedor de Calibración</label>
                    <select 
                      disabled={!['calibrado', 'no_calibrado'].includes(formEstado)}
                      value={formProveedorCalibracion} 
                      onChange={e => setFormProveedorCalibracion(e.target.value)} 
                      className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2.5 text-sm outline-none disabled:opacity-50 disabled:bg-surface-container-low" 
                    >
                      <option value="">-- Seleccionar Proveedor --</option>
                      {proveedores.map(p => (
                        <option key={p.id} value={p.nombre}>{p.nombre}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Subida de Certificados PDF */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  
                  {/* Certificado de Calibración */}
                  <div className={"space-y-2 border border-outline-variant/60 p-3 rounded-xl " + (formEstado !== 'calibrado' ? 'opacity-50 bg-surface-container-low pointer-events-none' : 'bg-white')}>
                    <label className="text-xs uppercase font-bold text-on-surface-variant block">
                      Certificado de Calibración Vigente
                    </label>
                    <div className="relative border border-dashed border-outline-variant hover:border-primary rounded-lg p-2.5 text-center cursor-pointer bg-surface-container-low/20">
                      <input 
                        type="file" 
                        accept="application/pdf"
                        disabled={formEstado !== 'calibrado'}
                        onChange={(e) => handlePdfChange(e, 'calibracion')} 
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full disabled:cursor-not-allowed" 
                      />
                      <span className="material-symbols-outlined text-[20px] text-primary mb-0.5">picture_as_pdf</span>
                      <p className="text-[11px] font-bold text-on-surface truncate">
                        {formCertificadoCalibracionNombre || 'Anexar Certificado (PDF)'}
                      </p>
                    </div>
                  </div>

                  {/* Certificado de Calidad (Destacado/Obligatorio si no hay última calibración) */}
                  <div className={`space-y-2 border p-3 rounded-xl transition-all ${
                    !formUltimaCalibracion 
                      ? 'border-status-warning bg-status-warning/5 ring-1 ring-status-warning' 
                      : 'border-outline-variant/60 bg-white'
                  }`}>
                    <label className="text-xs uppercase font-bold text-on-surface-variant flex items-center justify-between">
                      <span>Certificado de Calidad (Fabricante)</span>
                      {!formUltimaCalibracion && (
                        <span className="text-[9px] bg-status-warning text-on-status-warning px-1.5 py-0.5 rounded-full font-bold uppercase animate-pulse">Requerido</span>
                      )}
                    </label>
                    <div className="relative border border-dashed border-outline-variant hover:border-primary rounded-lg p-2.5 text-center cursor-pointer bg-surface-container-low/20">
                      <input 
                        type="file" 
                        accept="application/pdf" 
                        onChange={(e) => handlePdfChange(e, 'calidad')} 
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" 
                      />
                      <span className="material-symbols-outlined text-[20px] text-primary mb-0.5">verified_user</span>
                      <p className="text-[11px] font-bold text-on-surface truncate">
                        {formCertificadoCalidadNombre || 'Anexar Certificado (PDF)'}
                      </p>
                    </div>
                    {!formUltimaCalibracion && (
                      <p className="text-[10px] text-status-warning font-semibold leading-tight">
                        * Al no registrar fecha de última calibración, debe anexar el Certificado de Calidad provisto por el fabricante.
                      </p>
                    )}
                  </div>

                </div>

              </div>

              <div className="space-y-2">
                <label className="text-xs uppercase font-bold text-on-surface-variant block">Fotografías Anexadas (Máximo 5)</label>
                {formFotos.length < 5 && (
                  <div className="border-2 border-dashed border-outline-variant/60 hover:border-primary rounded-xl p-4 text-center cursor-pointer relative bg-surface-container-low/40">
                    <input type="file" accept="image/*" multiple onChange={handleFileChange} className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
                    <span className="material-symbols-outlined text-[32px] text-primary/70 mb-1">add_a_photo</span>
                    <p className="text-xs font-bold text-on-surface">Haz clic o arrastra fotos aquí</p>
                  </div>
                )}
                {formFotos.length > 0 && (
                  <div className="flex flex-wrap gap-3 pt-2">
                    {formFotos.map((foto, idx) => (
                      <div key={idx} className="relative w-16 h-16 rounded-lg overflow-hidden border border-outline-variant shadow">
                        <img src={foto} alt="" className="w-full h-full object-cover" />
                        <button type="button" onClick={() => handleEliminarFotoForm(idx)} className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-status-error text-white flex items-center justify-center cursor-pointer shadow hover:bg-red-700">
                          <span className="material-symbols-outlined text-[10px] font-bold">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-outline-variant flex justify-end gap-3">
                <button type="button" onClick={handleCancelarEquipo} className="border border-outline-variant text-on-surface text-sm font-bold px-5 py-2.5 rounded-xl hover:bg-surface-container-high transition-colors cursor-pointer">Cancelar</button>
                <button type="submit" disabled={isSubmitting} className="bg-primary hover:bg-primary-container text-on-primary text-sm font-bold px-6 py-2.5 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2 cursor-pointer">
                  {isSubmitting ? 'Guardando...' : 'Guardar Equipo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CREAR NUEVO PROVEEDOR */}
      {proveedorModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-unit-md animate-fade-in">
          <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col animate-scale-up">
            <div className="p-unit-md bg-surface-container-low border-b border-outline-variant flex justify-between items-center">
              <div className="flex items-center gap-unit-sm">
                <span className="material-symbols-outlined text-primary">handshake</span>
                <h4 className="font-bold text-on-surface">Registrar Proveedor</h4>
              </div>
              <button onClick={handleCancelarProveedor} className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full cursor-pointer"><span className="material-symbols-outlined">close</span></button>
            </div>

            <form onSubmit={handleGuardarProveedor} className="p-unit-lg space-y-4">
              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Nombre o Razón Social</label>
                <input type="text" value={formProvNombre} onChange={e => setFormProvNombre(e.target.value)} required className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary" placeholder="Ej. Laboratorio Metrológico Nacional" />
              </div>
              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-on-surface-variant">NIT o Registro de Habilitación</label>
                <input type="text" value={formProvNit} onChange={e => setFormProvNit(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary" placeholder="Ej. 900.123.456-7" />
              </div>
              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-on-surface-variant">Persona de Contacto</label>
                <input type="text" value={formProvContacto} onChange={e => setFormProvContacto(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary" placeholder="Ej. Ing. Carlos Pérez" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Teléfono</label>
                  <input type="text" value={formProvTelefono} onChange={e => setFormProvTelefono(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary" placeholder="Ej. +57 3001234567" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Email</label>
                  <input type="email" value={formProvEmail} onChange={e => setFormProvEmail(e.target.value)} className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary" placeholder="Ej. contacto@lab.com" />
                </div>
              </div>

              <div className="pt-4 border-t border-outline-variant flex justify-end gap-3">
                <button type="button" onClick={handleCancelarProveedor} className="border border-outline-variant text-on-surface text-sm font-bold px-5 py-2.5 rounded-xl hover:bg-surface-container-high transition-colors cursor-pointer">Cancelar</button>
                <button type="submit" disabled={isSubmitting} className="bg-primary hover:bg-primary-container text-on-primary text-sm font-bold px-6 py-2.5 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer">
                  {isSubmitting ? 'Guardando...' : 'Guardar Proveedor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VISOR DE CERTIFICADOS PDF EN PANTALLA COMPLETA */}
      {pdfPreviewUrl && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[60] flex flex-col p-4 animate-fade-in">
          <div className="bg-surface-container-lowest rounded-2xl w-full max-w-5xl mx-auto flex flex-col flex-grow border border-outline-variant overflow-hidden shadow-2xl">
            <div className="p-unit-md bg-surface-container-low border-b border-outline-variant flex justify-between items-center">
              <div className="flex items-center gap-unit-sm">
                <span className="material-symbols-outlined text-primary">{previewType === 'pdf' ? 'picture_as_pdf' : 'image'}</span>
                <h4 className="font-bold text-on-surface">{pdfPreviewTitle}</h4>
              </div>
              <div className="flex items-center gap-3">
                {previewType === 'pdf' && (
                  <>
                    <button 
                      onClick={() => {
                        if (confirm('¿Desea imprimir este documento/imagen?')) {
                          const printWindow = window.open(pdfPreviewUrl, '_blank')
                          if (printWindow) {
                            printWindow.onload = () => printWindow.print()
                          }
                        }
                      }}
                      className="bg-surface-container hover:bg-surface-container-high text-on-surface border border-outline-variant px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">print</span>
                      Imprimir
                    </button>
                    <button 
                      onClick={() => {
                        if (confirm('¿Desea descargar este documento/imagen?')) {
                          const a = document.createElement('a')
                          a.href = pdfPreviewUrl
                          a.download = `${pdfPreviewTitle.replace(/\s+/g, '_')}.${previewType === 'pdf' ? 'pdf' : 'jpg'}`
                          document.body.appendChild(a)
                          a.click()
                          document.body.removeChild(a)
                        }
                      }}
                      className="bg-primary/10 text-primary hover:bg-primary hover:text-on-primary border border-primary/20 hover:border-transparent px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">download</span>
                      Descargar
                    </button>
                  </>
                )}
                <button 
                  onClick={() => {
                    if (confirm('¿Desea cerrar el previsualizador?')) {
                      if (pdfPreviewUrl.startsWith('blob:')) URL.revokeObjectURL(pdfPreviewUrl)
                      setPdfPreviewUrl(null)
                    }
                  }} 
                  className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full cursor-pointer"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
            </div>

            <div className="flex-grow bg-surface-container-low p-4 flex items-center justify-center overflow-hidden">
              {previewType === 'pdf' ? (
                <iframe 
                  src={pdfPreviewUrl} 
                  className="w-full h-full rounded-xl border border-outline-variant bg-white"
                  title="Previsualizador"
                />
              ) : (
                <img 
                  src={pdfPreviewUrl} 
                  className="max-w-full max-h-full rounded-xl object-contain shadow-md"
                  alt="Previsualización"
                />
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
