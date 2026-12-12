'use client'

import React, { useState, useEffect } from 'react'
import { useRoleContext } from '@/contexts/UserRoleContext'
import { useRouter } from 'next/navigation'
import { getMuestrasParaRevision, procesarAuditoriaMuestra, AuditoriaEnsayo } from './actions'
import {
  getMicrobiologyForRevisionAction,
  approveMicrobiologyAnalysisAction,
  rejectMicrobiologyAnalysisAction,
} from '../microbiologia/actions'

interface MetricaEnsayo {
  asignado: boolean
  resultado: number | string | null
  unidad: string
  metodo?: string | null
  limite_min?: number | null
  limite_max?: number | null
  fecha_analisis?: string | null
  aprobado?: boolean | null
  observaciones?: string | null
}

interface MuestraRevision {
  id: string
  codigo_interno: string
  nombre_muestra?: string | null
  estado: string
  fecha_recoleccion: string
  created_at: string
  aprobada: boolean
  fecha_aprobacion?: string | null
  metricas: Record<string, any>
  estaciones_monitoreo?: { id: string; nombre: string; tipo_matriz: string }
  usuarios?: { id: string; nombre_completo: string; rol: string }
}

export default function RevisionPage() {
  const { effectiveRole } = useRoleContext()
  const router = useRouter()

  const [muestras, setMuestras] = useState<MuestraRevision[]>([])
  const [microPendientes, setMicroPendientes] = useState<any[]>([])
  const [processingMicroId, setProcessingMicroId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [expandedMuestra, setExpandedMuestra] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Estado para rastrear qué parámetros han sido seleccionados como "rechazados" (fuera de norma o con error) por muestra
  // rechazos[muestraId] = Set<nombreParametro>
  const [rechazosSeleccionados, setRechazosSeleccionados] = useState<Record<string, Set<string>>>({})

  // Modal para confirmar rechazos/aprobaciones
  const [actionModal, setActionModal] = useState<{
    isOpen: boolean
    muestraId: string
    codigoMuestra: string
    ensayosAsignados: [string, MetricaEnsayo][]
  }>({ isOpen: false, muestraId: '', codigoMuestra: '', ensayosAsignados: [] })
  
  const [comentariosRechazo, setComentariosRechazo] = useState<string>('')

  useEffect(() => {
    if (!['admin', 'director', 'coordinador'].includes(effectiveRole)) {
      router.push('/')
      return
    }
    cargarDatos()
  }, [effectiveRole])

  async function cargarDatos() {
    setLoading(true)
    setError(null)
    try {
      const [data, microData] = await Promise.all([
        getMuestrasParaRevision(),
        ['admin', 'director'].includes(effectiveRole)
          ? getMicrobiologyForRevisionAction()
          : Promise.resolve([]),
      ])
      setMuestras(data as MuestraRevision[])
      setMicroPendientes(microData || [])
      // Initialize sets for rejections
      const initialRechazos: Record<string, Set<string>> = {}
      data.forEach((m: any) => {
        initialRechazos[m.id] = new Set()
      })
      setRechazosSeleccionados(initialRechazos)
    } catch (err: any) {
      setError('Error al cargar datos de revisión.')
    } finally {
      setLoading(false)
    }
  }

  const toggleRechazo = (muestraId: string, parametro: string) => {
    setRechazosSeleccionados(prev => {
      const newSet = new Set(prev[muestraId])
      if (newSet.has(parametro)) {
        newSet.delete(parametro)
      } else {
        newSet.add(parametro)
      }
      return { ...prev, [muestraId]: newSet }
    })
  }

  async function handleConfirmarAccion() {
    const rechazados = rechazosSeleccionados[actionModal.muestraId]
    const esRechazoParcial = rechazados.size > 0
    
    if (esRechazoParcial && !comentariosRechazo.trim()) {
      alert('Debe ingresar un comentario explicando el motivo del rechazo para los parámetros seleccionados.')
      return
    }

    if (!window.confirm(esRechazoParcial
      ? '¿Confirma el rechazo parcial de los parámetros seleccionados?'
      : '¿Desea confirmar la aprobación definitiva de los resultados de esta muestra?')) {
      return
    }

    setIsSubmitting(true)
    try {
      const auditorias: AuditoriaEnsayo[] = actionModal.ensayosAsignados.map(([nombre, _]) => ({
        nombre,
        aprobado: !rechazados.has(nombre),
        observaciones: rechazados.has(nombre) ? comentariosRechazo : undefined
      }))

      const res = await procesarAuditoriaMuestra(actionModal.muestraId, auditorias, comentariosRechazo)
      
      if (res.success) {
        setActionModal({ isOpen: false, muestraId: '', codigoMuestra: '', ensayosAsignados: [] })
        setComentariosRechazo('')
        setSuccessMsg(esRechazoParcial 
          ? `Muestra ${actionModal.codigoMuestra} devuelta con ${rechazados.size} observaciones.` 
          : `Muestra ${actionModal.codigoMuestra} aprobada totalmente.`)
        await cargarDatos()
        setTimeout(() => setSuccessMsg(null), 5000)
      } else {
        alert('Error: ' + res.error)
      }
    } catch (err) {
      alert('Error inesperado.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function cumpleNorma(metrica: MetricaEnsayo): boolean | null {
    if (metrica.resultado === null || metrica.resultado === undefined || metrica.resultado === '') return null
    const val = typeof metrica.resultado === 'string' ? parseFloat(metrica.resultado) : metrica.resultado
    if (isNaN(val as number)) return null
    const num = val as number
    const minOk = metrica.limite_min === null || metrica.limite_min === undefined || num >= metrica.limite_min
    const maxOk = metrica.limite_max === null || metrica.limite_max === undefined || num <= metrica.limite_max
    return minOk && maxOk
  }

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-24 gap-4 text-on-surface-variant">
      <span className="material-symbols-outlined text-5xl animate-spin text-primary">refresh</span>
      <p className="text-body-lg font-medium">Cargando muestras para revisión...</p>
    </div>
  )

  if (error) return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <span className="material-symbols-outlined text-5xl text-error">error</span>
      <p className="text-body-lg font-medium text-error">{error}</p>
      <button onClick={cargarDatos} className="px-6 py-2 bg-primary text-on-primary rounded-full font-bold">Reintentar</button>
    </div>
  )

  const pendientes = muestras.filter(m => !m.aprobada)
  const aprobadas = muestras.filter(m => m.aprobada)

  return (
    <div className="flex flex-col gap-6">
      {/* HEADER */}
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <span className="material-symbols-outlined text-primary text-3xl">fact_check</span>
              <h1 className="text-headline-md font-bold text-on-surface">Revisión de Resultados</h1>
            </div>
            <p className="text-body-md text-on-surface-variant max-w-2xl">
              Seleccione los ensayos que no cumplen y devuelva la muestra, o apruebe la totalidad.
            </p>
          </div>
          <div className="flex gap-3 flex-wrap">
            <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-800 font-bold text-label-lg px-4 py-2 rounded-full">
              <span className="material-symbols-outlined text-[18px]">pending_actions</span>
              {pendientes.length} Pendiente{pendientes.length !== 1 ? 's' : ''}
            </div>
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-label-lg px-4 py-2 rounded-full">
              <span className="material-symbols-outlined text-[18px]">verified</span>
              {aprobadas.length} Aprobada{aprobadas.length !== 1 ? 's' : ''}
            </div>
          </div>
        </div>

        {successMsg && (
          <div className="mt-4 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold px-4 py-3 rounded-xl">
            <span className="material-symbols-outlined">check_circle</span>
            {successMsg}
          </div>
        )}
      </div>

      {/* PENDIENTES */}
      {pendientes.length === 0 ? (
        <div className="text-center py-20 bg-surface-container-lowest rounded-2xl border border-outline-variant/50">
          <span className="material-symbols-outlined text-6xl text-on-surface-variant/30 block mb-4">check_circle</span>
          <p className="text-title-md text-on-surface-variant font-medium">No hay muestras pendientes de revisión</p>
          <p className="text-body-sm text-on-surface-variant/60 mt-1">Cuando un analista marque una muestra como "Completada", aparecerá aquí.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <h2 className="text-title-md font-bold text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-amber-600">pending_actions</span>
            Pendientes de Aprobación
          </h2>
          {pendientes.map(muestra => {
            const ensayosAsignados = Object.entries(muestra.metricas || {})
              .filter(([key, m]: [string, any]) => !key.startsWith('_') && m && typeof m === 'object' && m.asignado && m.resultado !== null && m.resultado !== undefined && m.resultado !== '' && m.aprobado !== true) as [string, MetricaEnsayo][]
            const codigoAnalisisFis = typeof (muestra.metricas as any)?._codigo_analisis_fis === 'string'
              ? (muestra.metricas as any)._codigo_analisis_fis
              : null
            const totalEnsayos = ensayosAsignados.length
            const fuera = ensayosAsignados.filter(([, m]) => cumpleNorma(m) === false).length
            const isOpen = expandedMuestra === muestra.id
            const numRechazos = rechazosSeleccionados[muestra.id]?.size || 0

            return (
              <div key={muestra.id} className="bg-surface-container-lowest border border-outline-variant rounded-2xl overflow-hidden shadow-sm transition-all">
                {/* HEADER MUESTRA */}
                <div
                  className="p-5 cursor-pointer hover:bg-surface-container transition-colors flex items-center justify-between gap-4"
                  onClick={() => setExpandedMuestra(isOpen ? null : muestra.id)}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-11 h-11 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center">
                      <span className="material-symbols-outlined text-amber-600">science</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-on-surface text-title-sm">{muestra.codigo_interno}</h3>
                        {codigoAnalisisFis && (
                          <span className="text-xs font-mono font-bold px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md">
                            {codigoAnalisisFis}
                          </span>
                        )}
                        {fuera > 0 && (
                          <span className="text-xs font-bold uppercase px-2 py-0.5 bg-red-100 text-red-700 border border-red-200 rounded-full">
                            {fuera} fuera de norma
                          </span>
                        )}
                      </div>
                      <p className="text-body-sm text-on-surface-variant mt-0.5">
                        {muestra.estaciones_monitoreo?.nombre || 'Sin Estación'} •{' '}
                        Analista: {muestra.usuarios?.nombre_completo || 'Desconocido'} •{' '}
                        {new Date(muestra.created_at).toLocaleDateString('es-ES')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold uppercase px-3 py-1 bg-primary/10 text-primary rounded-full hidden sm:block">
                      {totalEnsayos} resultado{totalEnsayos !== 1 ? 's' : ''}
                    </span>
                    <span className="material-symbols-outlined text-on-surface-variant">
                      {isOpen ? 'expand_less' : 'expand_more'}
                    </span>
                  </div>
                </div>

                {/* DETALLE EXPANDIDO */}
                {isOpen && (
                  <div className="p-5 border-t border-outline-variant space-y-5 bg-surface-container-low">
                    {/* Tabla de resultados */}
                    <div className="overflow-x-auto rounded-xl border border-outline-variant bg-white">
                      <table className="w-full text-left border-collapse text-body-sm">
                        <thead>
                          <tr className="bg-surface-container border-b border-outline-variant text-xs uppercase font-bold text-on-surface-variant">
                            <th className="py-3 px-4 text-center w-16">Rechazar</th>
                            <th className="py-3 px-4">Parámetro</th>
                            <th className="py-3 px-4">Resultado</th>
                            <th className="py-3 px-4">Límites</th>
                            <th className="py-3 px-4">Norma</th>
                            <th className="py-3 px-4">Fecha Análisis</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant/30">
                          {ensayosAsignados.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-8 text-center text-on-surface-variant italic">
                                No hay resultados ingresados para esta muestra.
                              </td>
                            </tr>
                          ) : (
                            ensayosAsignados.map(([nombre, m]) => {
                              const norma = cumpleNorma(m)
                              const isRejected = rechazosSeleccionados[muestra.id]?.has(nombre)
                              return (
                                <tr key={nombre} className={`transition-colors ${isRejected ? 'bg-red-50/50' : 'hover:bg-primary/5'}`}>
                                  <td className="py-3 px-4 text-center">
                                    <input 
                                      type="checkbox" 
                                      className="w-5 h-5 rounded border-outline-variant text-error focus:ring-error cursor-pointer"
                                      checked={isRejected || false}
                                      onChange={() => toggleRechazo(muestra.id, nombre)}
                                      title="Seleccionar para rechazar y devolver al analista"
                                    />
                                  </td>
                                  <td className={`py-3 px-4 font-bold ${isRejected ? 'text-red-900' : 'text-on-surface'}`}>{nombre}</td>
                                  <td className={`py-3 px-4 font-bold ${isRejected ? 'text-red-700' : 'text-secondary'}`}>
                                    {m.resultado} <span className={`font-medium text-xs ${isRejected ? 'text-red-500' : 'text-on-surface-variant'}`}>{m.unidad}</span>
                                  </td>
                                  <td className="py-3 px-4 text-on-surface-variant text-xs">
                                    {m.limite_min !== null && m.limite_min !== undefined ? `≥ ${m.limite_min}` : ''}
                                    {m.limite_min !== null && m.limite_max !== null && m.limite_min !== undefined && m.limite_max !== undefined ? ' — ' : ''}
                                    {m.limite_max !== null && m.limite_max !== undefined ? `≤ ${m.limite_max}` : ''}
                                    {m.limite_min === null && m.limite_max === null ? '—' : ''}
                                  </td>
                                  <td className="py-3 px-4">
                                    {norma === null ? (
                                      <span className="text-on-surface-variant text-xs">Sin límite</span>
                                    ) : norma ? (
                                      <span className="flex items-center gap-1 text-emerald-700 font-bold text-xs">
                                        <span className="material-symbols-outlined text-[16px]">check_circle</span> Cumple
                                      </span>
                                    ) : (
                                      <span className="flex items-center gap-1 text-red-700 font-bold text-xs">
                                        <span className="material-symbols-outlined text-[16px]">cancel</span> Fuera
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3 px-4 text-on-surface-variant text-xs">
                                    {m.fecha_analisis ? new Date(m.fecha_analisis).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                                  </td>
                                </tr>
                              )
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Botones de acción */}
                    <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
                      <button
                        onClick={() => {
                          setComentariosRechazo('')
                          setActionModal({ 
                            isOpen: true, 
                            muestraId: muestra.id, 
                            codigoMuestra: muestra.codigo_interno, 
                            ensayosAsignados 
                          })
                        }}
                        className={`px-6 py-3 font-bold text-body-md rounded-full shadow-md transition-all flex items-center justify-center gap-2 text-white ${
                          numRechazos > 0
                            ? 'bg-error hover:opacity-90'
                            : 'bg-status-success hover:opacity-90'
                        }`}
                      >
                        <span className="material-symbols-outlined">
                          {numRechazos > 0 ? 'cancel' : 'verified'}
                        </span>
                        {numRechazos > 0 
                          ? `Rechazar Seleccionados (${numRechazos}) y Aprobar Restantes`
                          : 'Aprobar Todos los Resultados'
                        }
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* APROBADAS (ocultas para no saturar, pero pueden mostrarse igual) */}
      {/* ... omitting for brevity if not strictly needed, but let's keep them ... */}
      
      {/* MODAL ACCIÓN */}
      {/* SECCIÓN MICROBIOLOGÍA: EXCLUSIVO ADMIN Y DIRECTOR */}
      {['admin', 'director'].includes(effectiveRole) && (
        <section className="mt-8 bg-surface-container-lowest rounded-3xl border border-outline-variant/60 shadow-sm overflow-hidden">
          <div className="p-5 bg-emerald-50/70 border-b border-outline-variant/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-emerald-700 text-2xl">microbiology</span>
              <div>
                <h2 className="text-title-md font-bold text-on-surface">
                  Análisis Microbiológicos en Revisión (ColonyCount EPA)
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Aprobación y sellado ISO/IEC 17025 exclusivo para roles Admin y Director Técnico.
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
              {microPendientes.length} pendiente(s)
            </span>
          </div>

          {microPendientes.length === 0 ? (
            <div className="p-8 text-center text-sm text-on-surface-variant">
              No hay reportes microbiológicos pendientes de aprobación en este momento.
            </div>
          ) : (
            <div className="divide-y divide-outline-variant/40">
              {microPendientes.map((item) => {
                const isColiBlue = item.method_id === 'm-coliblue24'
                const analyst = item.metadata?.analystName || 'Analista'
                const busy = processingMicroId === item.id
                return (
                  <div
                    key={item.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-surface-container-low/40 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                          {item.analysis_code}
                        </span>
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900">
                          {isColiBlue ? 'm-ColiBlue24® (SM 9222 J)' : 'm-FC (SM 9222 D)'}
                        </span>
                        <span className="text-xs font-semibold text-on-surface-variant">
                          Ítem: <strong className="text-on-surface">{item.sample_code || '—'}</strong>
                        </span>
                      </div>
                      <p className="text-sm font-bold text-on-surface">
                        {item.station_name || 'Sin estación'}{' '}
                        {item.station_unique_code ? `(${item.station_unique_code})` : ''}
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        Analista: <strong>{analyst}</strong> • Resultado:{' '}
                        <strong className="text-emerald-700">
                          {item.primary_result_ufc ?? 0} UFC/100 mL
                        </strong>
                        {isColiBlue && item.secondary_result_ufc != null
                          ? ` (E. coli: ${item.secondary_result_ufc} UFC/100 mL)`
                          : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          const reason = window.prompt(
                            `Indique el motivo para devolver el análisis ${item.analysis_code} a borrador:`
                          )
                          if (!reason || !reason.trim()) return
                          if (
                            !window.confirm(
                              `¿Confirma devolver ${item.analysis_code} al analista para corrección?`
                            )
                          ) {
                            return
                          }
                          setProcessingMicroId(item.id)
                          try {
                            const res = await rejectMicrobiologyAnalysisAction(item.id, reason)
                            if (!res.success) {
                              alert(res.error || 'No se pudo devolver el análisis.')
                            } else {
                              setSuccessMsg(`Análisis ${item.analysis_code} devuelto a borrador.`)
                              await cargarDatos()
                            }
                          } finally {
                            setProcessingMicroId(null)
                          }
                        }}
                        className="px-4 py-2 rounded-full text-xs font-bold border border-red-200 text-red-700 bg-red-50 hover:bg-red-100 disabled:opacity-50"
                      >
                        Devolver a Borrador
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              `¿Confirma la aprobación y bloqueo definitivo (ISO/IEC 17025) del análisis ${item.analysis_code}?`
                            )
                          ) {
                            return
                          }
                          setProcessingMicroId(item.id)
                          try {
                            const res = await approveMicrobiologyAnalysisAction(item.id)
                            if (!res.success) {
                              alert(res.error || 'No se pudo aprobar el análisis.')
                            } else {
                              setSuccessMsg(
                                `Análisis ${item.analysis_code} aprobado y enviado al módulo de Reportes.`
                              )
                              await cargarDatos()
                            }
                          } finally {
                            setProcessingMicroId(null)
                          }
                        }}
                        className="px-4 py-2 rounded-full text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm disabled:opacity-50"
                      >
                        {busy ? 'Procesando...' : 'Aprobar y Bloquear (ISO 17025)'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {actionModal.isOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest rounded-3xl max-w-md w-full border border-outline-variant overflow-hidden shadow-2xl">
            <div className={`p-5 border-b border-outline-variant flex justify-between items-center ${rechazosSeleccionados[actionModal.muestraId]?.size > 0 ? 'bg-red-50' : 'bg-emerald-50'}`}>
              <div className="flex items-center gap-2">
                <span className={`material-symbols-outlined ${rechazosSeleccionados[actionModal.muestraId]?.size > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                  {rechazosSeleccionados[actionModal.muestraId]?.size > 0 ? 'cancel' : 'verified'}
                </span>
                <h4 className={`font-bold text-title-sm ${rechazosSeleccionados[actionModal.muestraId]?.size > 0 ? 'text-red-800' : 'text-emerald-800'}`}>
                  {rechazosSeleccionados[actionModal.muestraId]?.size > 0 ? 'Auditoría Parcial / Rechazo' : 'Aprobación Total'}
                </h4>
              </div>
              <button
                onClick={() => {
                  if (window.confirm('¿Estás seguro de que deseas salir? Se perderán los datos no guardados.')) {
                    setActionModal({ isOpen: false, muestraId: '', codigoMuestra: '', ensayosAsignados: [] })
                  }
                }}
                className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-body-md text-on-surface-variant">
                {rechazosSeleccionados[actionModal.muestraId]?.size > 0
                  ? <>Ha seleccionado <strong className="text-red-600">{rechazosSeleccionados[actionModal.muestraId].size} parámetros</strong> para rechazar de la muestra <strong className="text-on-surface">{actionModal.codigoMuestra}</strong>. Los parámetros restantes serán aprobados. La muestra se devolverá al analista.</>
                  : <>¿Confirma la aprobación de <strong>todos</strong> los parámetros de la muestra <strong className="text-on-surface">{actionModal.codigoMuestra}</strong>? Esta acción la bloqueará completamente.</>
                }
              </p>
              
              {rechazosSeleccionados[actionModal.muestraId]?.size > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">
                    Comentarios del rechazo <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    value={comentariosRechazo}
                    onChange={(e) => setComentariosRechazo(e.target.value)}
                    placeholder="Especifique qué debe corregir el analista..."
                    rows={3}
                    className="w-full bg-white border border-outline-variant rounded-xl p-3 text-body-sm outline-none focus:ring-2 focus:ring-primary resize-none"
                  />
                </div>
              )}
            </div>

            <div className="p-5 bg-surface-container-low border-t border-outline-variant flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('¿Estás seguro de que deseas salir? Se perderán los datos no guardados.')) {
                    setActionModal({ isOpen: false, muestraId: '', codigoMuestra: '', ensayosAsignados: [] })
                  }
                }}
                className="px-6 py-2.5 rounded-full text-label-lg font-bold text-on-surface-variant hover:bg-surface-container transition-colors"
                disabled={isSubmitting}
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmarAccion}
                disabled={isSubmitting || (rechazosSeleccionados[actionModal.muestraId]?.size > 0 && !comentariosRechazo.trim())}
                className={`px-6 py-2.5 rounded-full text-label-lg font-bold text-white transition-colors shadow-sm flex items-center gap-2 disabled:opacity-50 ${
                  rechazosSeleccionados[actionModal.muestraId]?.size > 0
                    ? 'bg-error hover:opacity-90'
                    : 'bg-status-success hover:opacity-90'
                }`}
              >
                {isSubmitting ? (
                  <><span className="material-symbols-outlined animate-spin text-sm">refresh</span> Procesando...</>
                ) : (
                  <>Confirmar Auditoría</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
