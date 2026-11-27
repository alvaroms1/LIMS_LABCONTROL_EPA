'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { useRoleContext } from '@/contexts/UserRoleContext'
import LimsCrudModule from '@/components/LimsCrudModule'
import { 
  getEnsayosCatalogo, 
  crearEnsayo, 
  actualizarEnsayo, 
  eliminarEnsayo 
} from './actions'

interface EnsayoCatalogo {
  id: string
  nombre: string
  unidad: string
  limite_min: number | null
  limite_max: number | null
  metodo: string | null
  created_at: string
}

export default function GestionEnsayosPage() {
  const { effectiveRole: userRole } = useRoleContext()
  const [userLoading, setUserLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'catalogo' | 'normas' | 'analistas' | 'equipos' | 'tipos_informes'>('catalogo')

  // Datos del catálogo
  const [ensayos, setEnsayos] = useState<EnsayoCatalogo[]>([])
  const [dataLoading, setDataLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Control de Modales
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [editingEnsayo, setEditingEnsayo] = useState<EnsayoCatalogo | null>(null)
  const [deletingEnsayoId, setDeletingEnsayoId] = useState<string>('')

  // Campos del Formulario
  const [formNombre, setFormNombre] = useState('')
  const [formUnidad, setFormUnidad] = useState('')
  const [formMetodo, setFormMetodo] = useState('')
  const [formLimiteMin, setFormLimiteMin] = useState('')
  const [formLimiteMax, setFormLimiteMax] = useState('')

  const router = useRouter()

  // 1. Validar el Rol del Usuario
  // (Rol ahora provisto por UserRoleContext)

  // 2. Cargar Catálogo de Ensayos (solo si está autorizado)
  async function cargarCatalogo() {
    try {
      setDataLoading(true)
      const data = await getEnsayosCatalogo()
      setEnsayos(data)
    } catch (err: any) {
      console.error('Error al cargar catálogo:', err)
      setErrorMsg('Error al conectar con la base de datos de Supabase.')
    } finally {
      setDataLoading(false)
    }
  }

  useEffect(() => {
    if (userRole === 'admin' || userRole === 'director') {
      cargarCatalogo()
    }
  }, [userRole])

  // Abrir Modal de Creación
  function handleAbrirCrear() {
    setEditingEnsayo(null)
    setFormNombre('')
    setFormUnidad('')
    setFormMetodo('')
    setFormLimiteMin('')
    setFormLimiteMax('')
    setErrorMsg(null)
    setFormModalOpen(true)
  }

  // Abrir Modal de Edición
  function handleAbrirEditar(ensayo: EnsayoCatalogo) {
    setEditingEnsayo(ensayo)
    setFormNombre(ensayo.nombre)
    setFormUnidad(ensayo.unidad)
    setFormMetodo(ensayo.metodo || '')
    setFormLimiteMin(ensayo.limite_min !== null ? ensayo.limite_min.toString() : '')
    setFormLimiteMax(ensayo.limite_max !== null ? ensayo.limite_max.toString() : '')
    setErrorMsg(null)
    setFormModalOpen(true)
  }

  // Abrir Modal de Eliminación
  function handleAbrirEliminar(id: string) {
    setDeletingEnsayoId(id)
    setConfirmDeleteOpen(true)
  }

  function handleCancelarEnsayo() {
    if (window.confirm('¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.')) {
      setFormModalOpen(false)
    }
  }

  // Guardar Formulario (Crear o Editar)
  async function handleGuardarEnsayo(e: React.FormEvent) {
    e.preventDefault()
    if (!formNombre.trim() || !formUnidad.trim()) {
      setErrorMsg('El nombre y la unidad son obligatorios.')
      return
    }

    if (!window.confirm('¿Está seguro de que desea guardar la información registrada?')) {
      return
    }

    setIsSubmitting(true)
    setErrorMsg(null)
    setSuccessMsg(null)

    const datos = {
      nombre: formNombre.trim(),
      unidad: formUnidad.trim(),
      metodo: formMetodo.trim() || null,
      limite_min: formLimiteMin.trim() !== '' ? parseFloat(formLimiteMin) : null,
      limite_max: formLimiteMax.trim() !== '' ? parseFloat(formLimiteMax) : null
    }

    try {
      if (editingEnsayo) {
        // Modo Edición
        const res = await actualizarEnsayo(editingEnsayo.id, datos)
        if (res.success) {
          setSuccessMsg(`Ensayo "${datos.nombre}" actualizado correctamente.`)
          setFormModalOpen(false)
          await cargarCatalogo()
        } else {
          setErrorMsg('Error al actualizar ensayo: ' + res.error)
        }
      } else {
        // Modo Creación
        const res = await crearEnsayo(datos)
        if (res.success) {
          setSuccessMsg(`Nuevo ensayo "${datos.nombre}" creado exitosamente.`)
          setFormModalOpen(false)
          await cargarCatalogo()
        } else {
          setErrorMsg('Error al crear ensayo: ' + res.error)
        }
      }
    } catch (err: any) {
      setErrorMsg('Error inesperado: ' + err.message)
    } finally {
      setIsSubmitting(false)
      setTimeout(() => setSuccessMsg(null), 4000)
    }
  }

  // Confirmar Eliminación
  async function handleConfirmarEliminar() {
    setIsSubmitting(true)
    setErrorMsg(null)
    setSuccessMsg(null)

    try {
      const res = await eliminarEnsayo(deletingEnsayoId)
      if (res.success) {
        setSuccessMsg('Ensayo eliminado correctamente del catálogo.')
        setConfirmDeleteOpen(false)
        await cargarCatalogo()
      } else {
        setErrorMsg('Error al eliminar ensayo: ' + res.error)
      }
    } catch (err: any) {
      setErrorMsg('Error inesperado: ' + err.message)
    } finally {
      setIsSubmitting(false)
      setTimeout(() => setSuccessMsg(null), 4000)
    }
  }

  // Pantalla de Carga de Usuario
  if (userLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-4">
        <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
        <p className="text-body-md text-on-surface-variant font-medium">Validando credenciales de acceso...</p>
      </div>
    )
  }

  // 🛡️ DENEGADO SI NO ES ADMIN O DIRECTOR
  if (userRole !== 'admin' && userRole !== 'director') {
    return (
      <div className="flex items-center justify-center min-h-[60vh] p-4">
        <div className="text-center space-y-5 bg-error-container text-on-error-container p-8 rounded-3xl max-w-md shadow-lg border border-error/10 animate-scale-up">
          <div className="w-16 h-16 rounded-full bg-error/10 flex items-center justify-center mx-auto">
            <span className="material-symbols-outlined text-error text-4xl animate-pulse">gpp_bad</span>
          </div>
          <h1 className="text-headline-sm font-extrabold tracking-tight">Acceso Denegado</h1>
          <p className="text-body-md text-on-error-container/85 font-medium leading-relaxed">
            Este módulo de <span className="font-bold">Gestión de Ensayos</span> es confidencial y está restringido estrictamente para los roles <span className="font-bold">[Administrador]</span> y <span className="font-bold">[Director]</span>.
          </p>
          <button
            onClick={() => router.push('/')}
            className="px-6 py-2.5 bg-error text-on-error font-bold text-body-md rounded-full shadow-md hover:bg-error/90 active:scale-[0.98] transition-all cursor-pointer inline-flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-sm">home</span>
            Volver al Dashboard
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Cabecera Principal */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-headline-md font-bold text-on-surface">Dirección de Laboratorio y Gestión de Ensayos</h1>
          <p className="text-body-md text-on-surface-variant mt-1">
            Administra los análisis físico-químicos, normas ambientales, analistas autorizados, equipos por parámetro y tipos de informes (ISO/IEC 17025).
          </p>
        </div>

        {activeTab === 'catalogo' && (
          <button
            onClick={handleAbrirCrear}
            className="px-5 py-3.5 bg-primary hover:opacity-95 text-on-primary font-bold text-body-md rounded-full shadow-md active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined">add_circle</span>
            Nuevo Ensayo
          </button>
        )}
      </div>

      {/* BARRA DE PESTAÑAS DIR. LABORATORIO LIMS-17025 */}
      <div className="flex flex-wrap border-b border-outline-variant/40 gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('catalogo')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'catalogo'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">tune</span>
          <span>Parámetros y Listado Parámetros</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('normas')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'normas'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">gavel</span>
          <span>Normas y Límites Permisibles</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('analistas')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'analistas'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">badge</span>
          <span>Ensayos vs Analistas</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('equipos')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'equipos'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">precision_manufacturing</span>
          <span>Parámetros por Equipo</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('tipos_informes')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'tipos_informes'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">description</span>
          <span>Tipos de Informes y Modificaciones</span>
        </button>
      </div>

      {/* Notificaciones / Toasts */}
      {successMsg && (
        <div className="bg-primary-container text-on-primary-container p-4 rounded-xl shadow-lg border border-primary/20 flex items-center gap-3 animate-fade-in">
          <span className="material-symbols-outlined text-primary">check_circle</span>
          <p className="text-body-md font-semibold">{successMsg}</p>
        </div>
      )}
      {errorMsg && (
        <div className="bg-error-container text-on-error-container p-4 rounded-xl shadow-lg border border-error/20 flex items-center gap-3 animate-fade-in">
          <span className="material-symbols-outlined text-error">error</span>
          <p className="text-body-md font-semibold">{errorMsg}</p>
        </div>
      )}

      {activeTab === 'catalogo' && (
      <>
      {/* Listado / Rejilla Principal */}
      {dataLoading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
          <p className="text-body-md text-on-surface-variant font-medium">Cargando base de datos de Supabase...</p>
        </div>
      ) : (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-sm overflow-hidden">
          <div className="bg-surface-container px-6 py-4 border-b border-outline-variant flex justify-between items-center">
            <h3 className="text-title-md font-bold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">tune</span>
              Catálogo de Parámetros Físico-Químicos
            </h3>
            <span className="text-label-sm font-bold uppercase px-3 py-1 bg-primary/10 text-primary rounded-full">
              {ensayos.length} {ensayos.length === 1 ? 'Parámetro' : 'Parámetros'}
            </span>
          </div>

          {ensayos.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low border-b border-outline-variant text-label-md font-bold text-on-surface-variant uppercase">
                    <th className="px-6 py-4">Nombre del Análisis</th>
                    <th className="px-6 py-4 text-center">Unidad</th>
                    <th className="px-6 py-4">Método de Referencia</th>
                    <th className="px-6 py-4 text-center">Límite Mínimo</th>
                    <th className="px-6 py-4 text-center">Límite Máximo</th>
                    <th className="px-6 py-4">Fecha Creación</th>
                    <th className="px-6 py-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {ensayos.map((ensayo) => (
                    <tr
                      key={ensayo.id}
                      className="border-b border-outline-variant/30 hover:bg-surface-container-low/50 transition-colors"
                    >
                      <td className="px-6 py-4.5 font-bold text-body-md text-primary">
                        {ensayo.nombre}
                      </td>
                      <td className="px-6 py-4.5 text-center text-body-md font-bold text-secondary">
                        {ensayo.unidad}
                      </td>
                      <td className="px-6 py-4.5 text-body-md font-bold text-on-surface-variant italic">
                        {ensayo.metodo ? (
                          <span className="bg-surface-container px-2.5 py-1 rounded-lg border border-outline-variant/35 text-on-surface font-semibold text-xs">
                            {ensayo.metodo}
                          </span>
                        ) : (
                          <span className="text-on-surface-variant/30 text-xs font-normal">No especificado</span>
                        )}
                      </td>
                      <td className="px-6 py-4.5 text-center text-body-md font-medium text-on-surface">
                        {ensayo.limite_min !== null ? (
                          <span className="bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 px-2.5 py-1 rounded-full text-xs">
                            &gt;= {ensayo.limite_min}
                          </span>
                        ) : (
                          <span className="text-on-surface-variant/40 italic text-xs">Sin límite</span>
                        )}
                      </td>
                      <td className="px-6 py-4.5 text-center text-body-md font-medium text-on-surface">
                        {ensayo.limite_max !== null ? (
                          <span className="bg-amber-50 text-amber-700 font-bold border border-amber-200 px-2.5 py-1 rounded-full text-xs">
                            &lt;= {ensayo.limite_max}
                          </span>
                        ) : (
                          <span className="text-on-surface-variant/40 italic text-xs">Sin límite</span>
                        )}
                      </td>
                      <td className="px-6 py-4.5 text-body-md text-on-surface-variant font-medium">
                        {new Date(ensayo.created_at).toLocaleString('es-ES', {
                          dateStyle: 'medium'
                        })}
                      </td>
                      <td className="px-6 py-4.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleAbrirEditar(ensayo)}
                            className="p-2 hover:bg-secondary/10 text-on-surface-variant hover:text-secondary rounded-full active:scale-95 transition-all cursor-pointer focus:outline-none"
                            title="Editar Ensayo"
                          >
                            <span className="material-symbols-outlined text-[20px]">edit</span>
                          </button>
                          <button
                            onClick={() => handleAbrirEliminar(ensayo.id)}
                            className="p-2 hover:bg-error/10 text-on-surface-variant hover:text-error rounded-full active:scale-95 transition-all cursor-pointer focus:outline-none"
                            title="Eliminar Ensayo"
                          >
                            <span className="material-symbols-outlined text-[20px]">delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-12 text-center text-body-lg text-on-surface-variant font-medium">
              El catálogo de análisis físico-químicos está vacío. Agrega un parámetro con el botón de arriba.
            </div>
          )}
        </div>
      )}
      </>
      )}

      {activeTab === 'normas' && (
        <LimsCrudModule
          collectionName="dir_normas"
          title="Normas, Listado de Normas, Normas - Parámetros y Paquetes con Norma"
          subtitle="Configuración de resoluciones ambientales, límites máximos permisibles y regla de decisión ILAC-G8 / ISO 17025"
          isoClause="ISO/IEC 17025:2017 Numeral 7.1.3 & 7.8.6"
          createButtonLabel="Nueva Norma Ambiental"
          fields={[
            { name: 'codigo', label: 'Código Norma', required: true, placeholder: 'Ej. NRM-0631' },
            { name: 'nombre', label: 'Nombre de la Norma / Resolución', required: true, placeholder: 'Ej. Resolución 0631 de 2015 - MADS' },
            { name: 'alcance_matriz', label: 'Matriz / Alcance', required: true, placeholder: 'Ej. Vertimientos Puntuales a Cuerpos de Agua Superficiales' },
            { name: 'vigencia', label: 'Año / Vigencia', required: true, placeholder: 'Ej. Vigente (2015)' },
            { name: 'regla_decision', label: 'Regla de Decisión (Conformidad)', type: 'select', required: true, options: ['Aceptación Simple (ILAC-G8 w=0)', 'Banda de Guarda No Binaria (ILAC-G8)', 'Banda de Guarda Conservadora (+U)', 'Sin Declaración de Conformidad'] },
            { name: 'estado', label: 'Estado', type: 'select', required: true, options: ['Activa', 'En Revisión', 'Derogada'] },
            { name: 'parametros_regulados', label: 'Parámetros Regulados y Límites Máximos Permisibles (VMP)', type: 'textarea', required: true, fullWidth: true, placeholder: 'Ej. pH (6.0-9.0), DBO5 (<=90 mg/L), DQO (<=180 mg/L), SST (<=90 mg/L)' },
          ]}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'nombre', label: 'Norma / Resolución' },
            { key: 'alcance_matriz', label: 'Alcance / Matriz' },
            { key: 'parametros_regulados', label: 'Parámetros y VMP' },
            { key: 'regla_decision', label: 'Regla de Decisión' },
            { key: 'vigencia', label: 'Vigencia' },
          ]}
        />
      )}

      {activeTab === 'analistas' && (
        <LimsCrudModule
          collectionName="dir_ensayos_analistas"
          title="Ensayos vs Analistas y Autorización de Competencia Técnica"
          subtitle="Matriz de calificación de analistas por método de ensayo, precisión R&R, incertidumbre expandida y fechas de habilitación"
          isoClause="ISO/IEC 17025:2017 Numeral 6.2.5 & 6.2.6"
          createButtonLabel="Autorizar Analista en Ensayo"
          fields={[
            { name: 'codigo', label: 'Código Autorización', required: true, placeholder: 'Ej. EA-01' },
            { name: 'analista', label: 'Nombre del Analista y Cargo', required: true, placeholder: 'Ej. Qco. Carlos Andrés Mejía (Analista Senior)' },
            { name: 'ensayo', label: 'Parámetro / Ensayo Autorizado', required: true, placeholder: 'Ej. Demanda Química de Oxígeno (DQO)' },
            { name: 'metodo', label: 'Método Estándar', required: true, placeholder: 'Ej. SM 5220 D' },
            { name: 'limite_cuantificacion', label: 'Límite de Cuantificación (LCM)', required: true, placeholder: 'Ej. 10.0 mg/L O2' },
            { name: 'incertidumbre_expandida', label: 'Incertidumbre Expandida (±U, k=2)', required: true, placeholder: 'Ej. ± 4.8% (k=2)' },
            { name: 'r_r_precision', label: 'Evaluación R&R (%RSD)', required: true, placeholder: 'Ej. RSD 2.1% (Aprobado)' },
            { name: 'fecha_autorizacion', label: 'Fecha de Habilitación', type: 'date', required: true },
            { name: 'estado', label: 'Estado de Competencia', type: 'select', required: true, options: ['Autorizado', 'En Entrenamiento', 'Re-evaluación Pendiente', 'Suspendido'] },
          ]}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'analista', label: 'Analista' },
            { key: 'ensayo', label: 'Ensayo Autorizado' },
            { key: 'metodo', label: 'Método' },
            { key: 'limite_cuantificacion', label: 'LCM' },
            { key: 'incertidumbre_expandida', label: 'Incertidumbre ±U' },
            { key: 'r_r_precision', label: 'Precisión R&R' },
            { key: 'fecha_autorizacion', label: 'F. Autorización' },
          ]}
        />
      )}

      {activeTab === 'equipos' && (
        <LimsCrudModule
          collectionName="dir_parametros_equipos"
          title="Parámetros por Equipo y Trazabilidad Metrológica"
          subtitle="Asociación de parámetros físico-químicos con equipos principales, auxiliares y materiales de referencia certificados (MRC)"
          isoClause="ISO/IEC 17025:2017 Numeral 6.4 & 6.5"
          statusField="estado_trazabilidad"
          createButtonLabel="Vincular Parámetro a Equipo"
          fields={[
            { name: 'codigo', label: 'Código Vínculo', required: true, placeholder: 'Ej. PEQ-01' },
            { name: 'parametro', label: 'Parámetro Físico-Químico', required: true, placeholder: 'Ej. pH (Potencial de Hidrógeno)' },
            { name: 'metodo', label: 'Método de Referencia', required: true, placeholder: 'Ej. SM 4500-H+ B' },
            { name: 'equipo_principal', label: 'Equipo Principal Asignado', required: true, placeholder: 'Ej. EQP-001 (Multiparámetro HQ40d)' },
            { name: 'equipo_auxiliar', label: 'Equipo Auxiliar / Sonda', required: true, placeholder: 'Ej. Sonda Intellical PHC101' },
            { name: 'patron_verificacion', label: 'Patrón / MRC de Verificación', required: true, placeholder: 'Ej. Buffers NIST pH 4.01, 7.00 y 10.01' },
            { name: 'estado_trazabilidad', label: 'Estado Trazabilidad', type: 'select', required: true, options: ['Trazable SI', 'En Calibración', 'Fuera de Servicio'] },
          ]}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'parametro', label: 'Parámetro' },
            { key: 'metodo', label: 'Método' },
            { key: 'equipo_principal', label: 'Equipo Principal' },
            { key: 'equipo_auxiliar', label: 'Equipo Auxiliar' },
            { key: 'patron_verificacion', label: 'Patrón / MRC' },
          ]}
        />
      )}

      {activeTab === 'tipos_informes' && (
        <LimsCrudModule
          collectionName="dir_tipos_informes"
          title="Tipos de Informes, Modificaciones y Eliminación Controlada de Muestras"
          subtitle="Plantillas de informes de resultados acreditados, suplementos por enmienda al informe y autorizaciones de dirección"
          isoClause="ISO/IEC 17025:2017 Numeral 7.8.1 & 7.8.8"
          createButtonLabel="Nuevo Tipo de Informe / Modificación"
          fields={[
            { name: 'codigo', label: 'Código Formato', required: true, placeholder: 'Ej. TINF-01' },
            { name: 'nombre', label: 'Nombre del Tipo de Informe / Operación', required: true, placeholder: 'Ej. Informe de Resultados Acreditado ONAC (Estándar)' },
            { name: 'codigo_formato_sgc', label: 'Código Documento SGC', required: true, placeholder: 'Ej. FOR-LAB-018 v4' },
            { name: 'incluye_declaracion_conformidad', label: 'Incluye Declaración de Conformidad', type: 'select', required: true, options: ['Sí (Bajo solicitud y regla de decisión)', 'Sí (Obligatorio)', 'No (Solo valores medidos)', 'Aplica a corrección de informe previo'] },
            { name: 'incluye_incertidumbre', label: 'Reporte de Incertidumbre (±U)', type: 'select', required: true, options: ['Sí (±U expandida k=2)', 'Opcional según cliente', 'No aplica'] },
            { name: 'firma_requerida', label: 'Firma Autorizada Requerida', required: true, placeholder: 'Ej. Director Técnico de Laboratorio' },
            { name: 'estado', label: 'Estado', type: 'select', required: true, options: ['Activo', 'En Revisión SGC', 'Obsoleto'] },
          ]}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'nombre', label: 'Tipo de Informe / Modificación' },
            { key: 'codigo_formato_sgc', label: 'Formato SGC' },
            { key: 'incluye_declaracion_conformidad', label: 'Declaración Conformidad' },
            { key: 'incluye_incertidumbre', label: 'Incertidumbre ±U' },
            { key: 'firma_requerida', label: 'Firma Requerida' },
          ]}
        />
      )}

      {/* Modal de Crear / Editar Ensayo */}
      {formModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-3xl p-6 sm:p-8 shadow-2xl relative animate-scale-up">
            
            {/* Cabecera */}
            <div className="flex items-center justify-between pb-4 border-b border-outline-variant mb-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary text-2xl">
                    {editingEnsayo ? 'edit' : 'add_circle'}
                  </span>
                </div>
                <div>
                  <h2 className="text-headline-sm font-bold text-on-surface">
                    {editingEnsayo ? 'Editar Ensayo' : 'Nuevo Ensayo Físico-Químico'}
                  </h2>
                  <p className="text-body-sm text-on-surface-variant font-medium">
                    {editingEnsayo ? 'Modifica los valores del parámetro' : 'Crea un nuevo ensayo para asignación'}
                  </p>
                </div>
              </div>
              <button
                onClick={handleCancelarEnsayo}
                className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant hover:text-on-surface cursor-pointer focus:outline-none"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* Formulario */}
            <form onSubmit={handleGuardarEnsayo} className="space-y-5">
              
              <div className="space-y-1.5">
                <label className="text-label-sm font-bold text-on-surface-variant uppercase" htmlFor="nombre-input">
                  Nombre del Análisis *
                </label>
                <input
                  id="nombre-input"
                  type="text"
                  required
                  value={formNombre}
                  onChange={(e) => setFormNombre(e.target.value)}
                  className="w-full bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-body-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all font-bold text-primary"
                  placeholder="Ej: Oxígeno Disuelto"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-label-sm font-bold text-on-surface-variant uppercase" htmlFor="unidad-input">
                  Unidad de Medida *
                </label>
                <input
                  id="unidad-input"
                  type="text"
                  required
                  value={formUnidad}
                  onChange={(e) => setFormUnidad(e.target.value)}
                  className="w-full bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-body-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all font-bold text-secondary"
                  placeholder="Ej: mg/L, NTU, pH, °C"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-label-sm font-bold text-on-surface-variant uppercase" htmlFor="metodo-input">
                  Método de Ensayo (Estándar Internacional)
                </label>
                <input
                  id="metodo-input"
                  type="text"
                  value={formMetodo}
                  onChange={(e) => setFormMetodo(e.target.value)}
                  className="w-full bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-body-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all font-bold text-on-surface"
                  placeholder="Ej: SM 4500-H+ B, EPA 180.1"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-label-sm font-bold text-on-surface-variant uppercase" htmlFor="min-input">
                    Límite Mínimo
                  </label>
                  <input
                    id="min-input"
                    type="number"
                    step="any"
                    value={formLimiteMin}
                    onChange={(e) => setFormLimiteMin(e.target.value)}
                    className="w-full bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-body-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all font-medium text-on-surface"
                    placeholder="Ninguno"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-label-sm font-bold text-on-surface-variant uppercase" htmlFor="max-input">
                    Límite Máximo
                  </label>
                  <input
                    id="max-input"
                    type="number"
                    step="any"
                    value={formLimiteMax}
                    onChange={(e) => setFormLimiteMax(e.target.value)}
                    className="w-full bg-surface-container border border-outline-variant rounded-xl px-4 py-3 text-body-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all font-medium text-on-surface"
                    placeholder="Ninguno"
                  />
                </div>
              </div>

              {/* Acciones del Modal */}
              <div className="pt-4 border-t border-outline-variant mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={handleCancelarEnsayo}
                  className="px-5 py-3 border border-outline-variant hover:bg-surface-container text-on-surface-variant font-bold text-body-md rounded-full active:scale-[0.98] transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-3 bg-primary hover:opacity-95 text-on-primary font-bold text-body-md rounded-full shadow-md active:scale-[0.98] transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? 'Guardando...' : 'Guardar Ensayo'}
                  <span className="material-symbols-outlined">save</span>
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* Modal de Confirmación de Eliminación */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-3xl p-6 text-center shadow-2xl relative animate-scale-up">
            <div className="w-14 h-14 rounded-full bg-error/10 flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-error text-3xl">delete_forever</span>
            </div>
            <h3 className="text-headline-sm font-bold text-on-surface">¿Eliminar Ensayo?</h3>
            <p className="text-body-md text-on-surface-variant font-medium mt-2 leading-relaxed">
              ¿Estás seguro de que deseas eliminar este ensayo del catálogo? Esta acción no se puede deshacer. 
              <br />
              <span className="text-xs text-on-surface-variant/80 italic mt-2 block">
                (Nota: Los registros históricos de las muestras que ya tengan este ensayo asignado no se verán afectados).
              </span>
            </p>

            <div className="flex justify-center gap-3 mt-6">
              <button
                onClick={() => setConfirmDeleteOpen(false)}
                className="px-5 py-3 border border-outline-variant hover:bg-surface-container text-on-surface-variant font-bold text-body-md rounded-full active:scale-[0.98] transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmarEliminar}
                disabled={isSubmitting}
                className="px-6 py-3 bg-error hover:bg-error/90 text-on-error font-bold text-body-md rounded-full shadow-md active:scale-[0.98] transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Eliminando...' : 'Sí, Eliminar'}
                <span className="material-symbols-outlined text-sm">delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
