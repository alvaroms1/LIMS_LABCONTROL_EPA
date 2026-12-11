'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
  getMuestrasRecepcion,
  registrarRecepcionMuestra,
  registrarRecepcionLote,
  revertirRecepcion,
  DatosRecepcion
} from './actions'
import { useRoleContext } from '@/contexts/UserRoleContext'
import RecepcionAnalytics from '@/components/recepcion/RecepcionAnalytics'
import ModalRecepcion from '@/components/recepcion/ModalRecepcion'
import ModalDetalleRecepcion from '@/components/recepcion/ModalDetalleRecepcion'
import LimsCrudModule from '@/components/LimsCrudModule'

interface Muestra {
  id: string
  codigo_interno: string
  nombre_muestra?: string | null
  estado: string
  metricas?: Record<string, any>
  id_monitoreo?: string | null
  fecha_recoleccion?: string
  hora_monitoreo?: string | null
  tipo_envase?: string | null
  preservacion?: string | null
  estaciones_monitoreo?: {
    id: string
    nombre: string
    tipo_matriz: string
    latitud?: number | null
    longitud?: number | null
    codigo_estacion?: string | null
  } | null
  usuarios?: { id: string; nombre_completo: string; rol?: string } | null
  responsable_muestreo?: { id: string; nombre_completo: string; rol?: string } | null
  solicitudes_servicio?: {
    id: string
    radicado: string
    tipo_solicitud?: string
    detalles?: any
    clientes?: { id: string; nombre_empresa: string; nit?: string } | null
  } | null
  created_at: string
}

interface LoteMonitoreo {
  id_monitoreo: string
  estacionNombre: string
  tipoMatriz: string
  fechaRecoleccion: string
  responsableMuestreo: string
  solicitudRadicado: string
  totalMuestras: number
  pendientes: number
  recibidas: number
  rechazadas: number
  muestras: Muestra[]
}

export default function RecepcionPage() {
  const { effectiveRole } = useRoleContext()
  const [muestras, setMuestras] = useState<Muestra[]>([])
  const [loading, setLoading] = useState(true)

  // Filtros y Búsqueda
  const [busqueda, setBusqueda] = useState('')
  const [filtroMatriz, setFiltroMatriz] = useState('TODAS')
  const [filtroEstado, setFiltroEstado] = useState<'TODOS' | 'pendientes' | 'recibidas' | 'rechazadas'>('TODOS')
  const [activeTab, setActiveTab] = useState<'individual' | 'lotes' | 'historial' | 'subcontratacion'>('individual')

  // Modales
  const [modalRecepcionOpen, setModalRecepcionOpen] = useState(false)
  const [selectedMuestra, setSelectedMuestra] = useState<Muestra | null>(null)
  const [loteMuestrasSeleccionadas, setLoteMuestrasSeleccionadas] = useState<Muestra[]>([])
  const [modalDetalleOpen, setModalDetalleOpen] = useState(false)
  const [muestraDetalle, setMuestraDetalle] = useState<Muestra | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Cargar datos al montar
  useEffect(() => {
    cargarDatos()
  }, [])

  // Sincronización automática de pestañas desde la URL (?tab=...) o buscador global
  useEffect(() => {
    const validTabs = ['individual', 'lotes', 'historial', 'subcontratacion']
    const syncTab = () => {
      if (typeof window === 'undefined') return
      const tab = new URLSearchParams(window.location.search).get('tab')
      if (tab && validTabs.includes(tab)) {
        setActiveTab(tab as any)
      }
    }
    syncTab()
    window.addEventListener('popstate', syncTab)
    const onCustom = (e: any) => {
      if (e.detail?.tab && validTabs.includes(e.detail.tab)) {
        setActiveTab(e.detail.tab)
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
    const data = await getMuestrasRecepcion()
    setMuestras(data as Muestra[])
    setLoading(false)
  }

  // Filtrado de muestras
  const muestrasFiltradas = useMemo(() => {
    return muestras.filter((m) => {
      // 1. Filtro por matriz
      const matriz = m.estaciones_monitoreo?.tipo_matriz || ''
      const cumpleMatriz = filtroMatriz === 'TODAS' || matriz === filtroMatriz

      // 2. Filtro por estado
      let cumpleEstado = true
      if (filtroEstado === 'pendientes') {
        cumpleEstado = m.estado === 'ingresada'
      } else if (filtroEstado === 'recibidas') {
        cumpleEstado = m.estado !== 'ingresada' && m.estado !== 'rechazada'
      } else if (filtroEstado === 'rechazadas') {
        cumpleEstado = m.estado === 'rechazada'
      }

      // 3. Filtro de búsqueda textual
      const q = busqueda.trim().toLowerCase()
      const clienteNombre = m.solicitudes_servicio?.clientes?.nombre_empresa 
        || m.solicitudes_servicio?.detalles?.cliente_interno 
        || ''
      const cumpleBusqueda = q === '' ||
        m.codigo_interno.toLowerCase().includes(q) ||
        (m.nombre_muestra && m.nombre_muestra.toLowerCase().includes(q)) ||
        (m.id_monitoreo && m.id_monitoreo.toLowerCase().includes(q)) ||
        (m.estaciones_monitoreo?.nombre && m.estaciones_monitoreo.nombre.toLowerCase().includes(q)) ||
        (m.solicitudes_servicio?.radicado && m.solicitudes_servicio.radicado.toLowerCase().includes(q)) ||
        clienteNombre.toLowerCase().includes(q)

      return cumpleMatriz && cumpleEstado && cumpleBusqueda
    })
  }, [muestras, filtroMatriz, filtroEstado, busqueda])

  // Agrupación por Lote de Monitoreo
  const lotesMonitoreo = useMemo(() => {
    const map: Record<string, LoteMonitoreo> = {}

    muestrasFiltradas.forEach((m) => {
      const idMon = m.id_monitoreo || 'MON-SIN-ASIGNAR'
      if (!map[idMon]) {
        map[idMon] = {
          id_monitoreo: idMon,
          estacionNombre: m.estaciones_monitoreo?.nombre || 'Sin Estación',
          tipoMatriz: m.estaciones_monitoreo?.tipo_matriz || 'N/A',
          fechaRecoleccion: m.fecha_recoleccion || m.created_at,
          responsableMuestreo: m.responsable_muestreo?.nombre_completo || 'No especificado',
          solicitudRadicado: m.solicitudes_servicio?.radicado || 'N/A',
          totalMuestras: 0,
          pendientes: 0,
          recibidas: 0,
          rechazadas: 0,
          muestras: []
        }
      }

      map[idMon].totalMuestras++
      if (m.estado === 'ingresada') map[idMon].pendientes++
      else if (m.estado === 'rechazada') map[idMon].rechazadas++
      else map[idMon].recibidas++

      map[idMon].muestras.push(m)
    })

    return Object.values(map).sort((a, b) => b.id_monitoreo.localeCompare(a.id_monitoreo))
  }, [muestrasFiltradas])

  // Obtener lista única de matrices para selector
  const listaMatrices = useMemo(() => {
    const setM = new Set<string>()
    muestras.forEach((m) => {
      if (m.estaciones_monitoreo?.tipo_matriz) {
        setM.add(m.estaciones_monitoreo.tipo_matriz)
      }
    })
    return Array.from(setM)
  }, [muestras])

  // Muestras recibidas para el historial
  const muestrasHistorial = useMemo(() => {
    return muestrasFiltradas.filter((m) => m.metricas?.recepcion)
  }, [muestrasFiltradas])

  // Handlers de Recepción
  function handleAbrirRecepcionIndividual(m: Muestra) {
    setSelectedMuestra(m)
    setLoteMuestrasSeleccionadas([])
    setModalRecepcionOpen(true)
  }

  function handleAbrirRecepcionLote(lote: LoteMonitoreo) {
    const muestrasPendientes = lote.muestras.filter((m) => m.estado === 'ingresada')
    if (muestrasPendientes.length === 0) {
      alert("Todas las muestras de este lote ya fueron recibidas en el laboratorio.")
      return
    }
    setSelectedMuestra(null)
    setLoteMuestrasSeleccionadas(muestrasPendientes)
    setModalRecepcionOpen(true)
  }

  function handleVerDetalle(m: Muestra) {
    setMuestraDetalle(m)
    setModalDetalleOpen(true)
  }

  async function handleRevertirRecepcion(m: Muestra) {
    if (!confirm(`¿Está seguro de que desea REVERTIR la recepción de la muestra ${m.codigo_interno}? La muestra volverá al estado 'ingresada' y se borrarán sus datos de recepción.`)) {
      return
    }

    setLoading(true)
    const res = await revertirRecepcion(m.id)
    if (res.success) {
      await cargarDatos()
    } else {
      alert('Error al revertir: ' + res.error)
      setLoading(false)
    }
  }

  async function handleSubmitRecepcion(datos: DatosRecepcion) {
    setIsSubmitting(true)

    try {
      if (loteMuestrasSeleccionadas.length > 0) {
        // Recepción en lote
        const ids = loteMuestrasSeleccionadas.map((m) => m.id)
        const res = await registrarRecepcionLote(ids, datos)
        if (res.success) {
          setModalRecepcionOpen(false)
          await cargarDatos()
        } else {
          alert('Error al registrar recepción en lote: ' + res.error)
        }
      } else if (selectedMuestra) {
        // Recepción individual
        const res = await registrarRecepcionMuestra(selectedMuestra.id, datos)
        if (res.success) {
          setModalRecepcionOpen(false)
          await cargarDatos()
        } else {
          alert('Error al registrar recepción: ' + res.error)
        }
      }
    } catch (err: any) {
      alert('Error inesperado: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Verificación de Roles Operacionales de Laboratorio
  const allowedRoles = ['admin', 'director', 'coordinador', 'lider', 'analista']
  if (!allowedRoles.includes(effectiveRole)) {
    return (
      <div className="p-8 bg-surface-container-lowest/80 backdrop-blur-md rounded-2xl border border-outline-variant/30 text-center space-y-3">
        <span className="material-symbols-outlined text-4xl text-error">lock</span>
        <h2 className="text-xl font-bold text-on-surface">Acceso Restringido</h2>
        <p className="text-on-surface-variant text-sm">
          El módulo de Recepción de Muestras está disponible para Analistas, Coordinadores, Directores y Administradores.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header del Módulo */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[32px]">move_to_inbox</span>
            <h1 className="text-3xl font-extrabold text-on-surface tracking-tight">
              Recepción de Muestras
            </h1>
          </div>
          <p className="text-on-surface-variant text-sm mt-1">
            Control de ingreso físico al laboratorio, cadena de custodia, verificación de envases y rangos térmicos (ISO/IEC 17025)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={cargarDatos}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-surface-container-lowest hover:bg-surface-container border border-outline-variant/30 rounded-xl text-on-surface text-xs font-bold shadow-sm transition-all active:scale-95 disabled:opacity-50"
          >
            <span className={`material-symbols-outlined text-[18px] ${loading ? 'animate-spin text-primary' : ''}`}>
              refresh
            </span>
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {/* Analytics y KPIs en Recepción */}
      <RecepcionAnalytics muestras={muestras} />

      {/* Barra de Filtros y Búsqueda */}
      <section className="bg-surface-container-lowest/80 backdrop-blur-md rounded-2xl border border-outline-variant/30 p-4 shadow-sm flex flex-col xl:flex-row flex-wrap gap-4 items-center justify-between">
        {/* Input de Búsqueda */}
        <div className="relative flex items-center flex-grow min-w-[280px] w-full xl:w-auto">
          <span className="material-symbols-outlined absolute left-3.5 text-on-surface-variant pointer-events-none text-[20px]">
            search
          </span>
          <input
            type="text"
            placeholder="Buscar por código (IE-...), monitoreo (MON-...), estación, cliente o radicado..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full bg-white border border-outline-variant/40 rounded-xl pl-11 pr-4 py-2.5 text-xs outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all placeholder:text-on-surface-variant/60"
          />
          {busqueda && (
            <button
              onClick={() => setBusqueda('')}
              className="absolute right-3 text-on-surface-variant hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[16px]">cancel</span>
            </button>
          )}
        </div>

        {/* Controles de Filtros */}
        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
          {/* Filtro Estado */}
          <div className="relative min-w-[170px] flex-1 sm:flex-initial">
            <select
              value={filtroEstado}
              onChange={(e: any) => setFiltroEstado(e.target.value)}
              className="w-full bg-white border border-outline-variant/40 rounded-xl px-3 py-2 text-xs font-medium outline-none focus:ring-2 focus:ring-primary appearance-none cursor-pointer pr-8"
            >
              <option value="TODOS">Todos los Estados</option>
              <option value="pendientes">Pendientes de Ingreso</option>
              <option value="recibidas">Recibidas en Laboratorio</option>
              <option value="rechazadas">Rechazadas</option>
            </select>
            <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">
              expand_more
            </span>
          </div>

          {/* Filtro Matriz */}
          <div className="relative min-w-[160px] flex-1 sm:flex-initial">
            <select
              value={filtroMatriz}
              onChange={(e) => setFiltroMatriz(e.target.value)}
              className="w-full bg-white border border-outline-variant/40 rounded-xl px-3 py-2 text-xs font-medium outline-none focus:ring-2 focus:ring-primary appearance-none cursor-pointer pr-8"
            >
              <option value="TODAS">Todas las Matrices</option>
              {listaMatrices.map((mat) => (
                <option key={mat} value={mat}>{mat}</option>
              ))}
            </select>
            <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none text-[18px]">
              expand_more
            </span>
          </div>
        </div>
      </section>

      {/* Navegación por Pestañas (Tabs) */}
      <div className="flex border-b border-outline-variant/30 gap-2">
        <button
          onClick={() => setActiveTab('individual')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'individual'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">view_list</span>
          <span>Muestras Individuales</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-surface-container font-mono">
            {muestrasFiltradas.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('lotes')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'lotes'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">inventory_2</span>
          <span>Por Lote de Monitoreo</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-surface-container font-mono">
            {lotesMonitoreo.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('historial')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'historial'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">history</span>
          <span>Comprobantes y Auditoría</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-surface-container font-mono">
            {muestrasHistorial.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('subcontratacion')}
          className={`flex items-center gap-2 px-5 py-3 font-bold text-xs border-b-2 transition-all cursor-pointer ${
            activeTab === 'subcontratacion'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/40 rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">handshake</span>
          <span>Subcontratación Ensayos, Administrar Muestras y Elimina Ensayos</span>
        </button>
      </div>

      {/* Contenido Principal según Tab Activo */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 space-y-3 bg-surface-container-lowest/80 rounded-2xl border border-outline-variant/30">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
          <p className="text-xs text-on-surface-variant font-medium">Cargando muestras y registros de recepción...</p>
        </div>
      ) : (
        <>
          {/* TAB 1: MUESTRAS INDIVIDUALES */}
          {activeTab === 'individual' && (
            <section className="bg-surface-container-lowest/80 backdrop-blur-md rounded-2xl border border-outline-variant/30 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-surface-container-low/80 border-b border-outline-variant/30 text-on-surface-variant font-bold uppercase tracking-wider">
                      <th className="p-3.5 pl-5">Código / Muestra</th>
                      <th className="p-3.5">Monitoreo / Radicado</th>
                      <th className="p-3.5">Estación / Matriz</th>
                      <th className="p-3.5">Fecha Muestreo</th>
                      <th className="p-3.5">Envases Previstos</th>
                      <th className="p-3.5">Temp. Llegada</th>
                      <th className="p-3.5">Estado</th>
                      <th className="p-3.5 pr-5 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {muestrasFiltradas.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-12 text-center text-on-surface-variant">
                          <span className="material-symbols-outlined text-4xl mb-2 opacity-50">search_off</span>
                          <p className="font-semibold text-sm">No se encontraron muestras que coincidan con los filtros.</p>
                          <p className="text-[11px] mt-1">Pruebe ajustando los filtros de búsqueda o estado.</p>
                        </td>
                      </tr>
                    ) : (
                      muestrasFiltradas.map((m) => {
                        const rec = m.metricas?.recepcion
                        const envases = m.metricas?.envases_requeridos || []
                        const esPendiente = m.estado === 'ingresada'
                        const esRechazada = m.estado === 'rechazada'

                        return (
                          <tr
                            key={m.id}
                            className="hover:bg-surface-container-low/40 transition-colors"
                          >
                            {/* Código / Nombre */}
                            <td className="p-3.5 pl-5">
                              {esRechazada ? (
                                <span className="font-mono font-bold text-red-600 text-xs block">
                                  [SIN CÓDIGO ASIGNADO]
                                </span>
                              ) : (
                                <span className="font-mono font-extrabold text-primary text-xs block">
                                  {m.codigo_interno}
                                </span>
                              )}
                              {m.nombre_muestra ? (
                                <span className="text-on-surface font-medium text-[11px] block mt-0.5">
                                  {m.nombre_muestra}
                                </span>
                              ) : (
                                <span className="text-on-surface-variant/60 text-[10px] italic">
                                  Sin nombre asignado
                                </span>
                              )}
                            </td>

                            {/* Monitoreo / Radicado */}
                            <td className="p-3.5">
                              <span className="font-mono text-on-surface font-semibold text-[11px] block">
                                {m.id_monitoreo || 'N/A'}
                              </span>
                              <span className="text-on-surface-variant text-[10px] block mt-0.5">
                                Rad: {m.solicitudes_servicio?.radicado || 'N/A'}
                              </span>
                            </td>

                            {/* Estación / Matriz */}
                            <td className="p-3.5">
                              <span className="font-semibold text-on-surface block">
                                {m.estaciones_monitoreo?.nombre || 'N/A'}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant text-[10px] font-medium inline-block mt-0.5 border border-outline-variant/30">
                                {m.estaciones_monitoreo?.tipo_matriz || 'N/A'}
                              </span>
                            </td>

                            {/* Fecha Muestreo */}
                            <td className="p-3.5 text-on-surface">
                              <span className="block font-medium">
                                {m.fecha_recoleccion ? new Date(m.fecha_recoleccion).toLocaleDateString() : 'N/A'}
                              </span>
                              {m.hora_monitoreo && (
                                <span className="text-on-surface-variant text-[10px]">
                                  {m.hora_monitoreo}
                                </span>
                              )}
                            </td>

                            {/* Envases Previstos */}
                            <td className="p-3.5">
                              {envases.length > 0 ? (
                                <div className="flex flex-col gap-1 max-w-[180px]">
                                  {envases.map((env: any, idx: number) => (
                                    <span key={idx} className="text-[10px] text-on-surface-variant truncate">
                                      <strong className="text-primary">{env.cantidad}x</strong> {env.tipoEnvase}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-on-surface-variant/60 text-[11px] italic">
                                  {m.tipo_envase || 'No especificado'}
                                </span>
                              )}
                            </td>

                            {/* Temperatura de Llegada */}
                            <td className="p-3.5">
                              {rec?.temperatura !== undefined ? (
                                <span className={`inline-flex items-center gap-1 font-mono font-bold text-xs px-2.5 py-1 rounded-lg border ${
                                  rec.temperatura <= 6
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}>
                                  <span className="material-symbols-outlined text-[14px]">thermostat</span>
                                  {rec.temperatura}°C
                                </span>
                              ) : (
                                <span className="text-on-surface-variant/60 text-[11px]">
                                  Pendiente
                                </span>
                              )}
                            </td>

                            {/* Estado Badge */}
                            <td className="p-3.5">
                              {m.estado === 'ingresada' ? (
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-800 border border-amber-500/30 inline-flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                  Pendiente
                                </span>
                              ) : m.estado === 'registrada' ? (
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-900 border border-amber-500/40 inline-flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                  Recibida (registrada)
                                </span>
                              ) : m.estado === 'en_analisis' ? (
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-800 border border-blue-500/30 inline-flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                                  Recibida (en_analisis)
                                </span>
                              ) : m.estado === 'completada' ? (
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 inline-flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                  Recibida (completada)
                                </span>
                              ) : m.estado === 'rechazada' ? (
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-500/10 text-red-700 border border-red-500/20 inline-flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                                  Rechazada
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-surface-container text-on-surface-variant border border-outline-variant/30 inline-flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-outline"></span>
                                  {m.estado}
                                </span>
                              )}
                            </td>

                            {/* Acciones */}
                            <td className="p-3.5 pr-5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {esPendiente ? (
                                  <button
                                    onClick={() => handleAbrirRecepcionIndividual(m)}
                                    className="px-3 py-1.5 bg-primary hover:bg-primary/90 text-on-primary rounded-xl font-bold text-xs shadow-sm shadow-primary/20 transition-all active:scale-95 flex items-center gap-1"
                                  >
                                    <span className="material-symbols-outlined text-[16px]">check</span>
                                    Recibir
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      onClick={() => handleVerDetalle(m)}
                                      title="Ver comprobante de recepción"
                                      className="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors"
                                    >
                                      <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                                    </button>
                                    <button
                                      onClick={() => handleAbrirRecepcionIndividual(m)}
                                      title="Modificar datos de recepción"
                                      className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-lg transition-colors"
                                    >
                                      <span className="material-symbols-outlined text-[18px]">edit</span>
                                    </button>
                                    {(effectiveRole === 'admin' || effectiveRole === 'director') && (
                                      <button
                                        onClick={() => handleRevertirRecepcion(m)}
                                        title="Revertir recepción"
                                        className="p-1.5 text-error hover:bg-error/10 rounded-lg transition-colors"
                                      >
                                        <span className="material-symbols-outlined text-[18px]">undo</span>
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 2: POR LOTE DE MONITOREO */}
          {activeTab === 'lotes' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {lotesMonitoreo.length === 0 ? (
                <div className="col-span-full p-12 text-center text-on-surface-variant bg-surface-container-lowest/80 rounded-2xl border border-outline-variant/30">
                  <span className="material-symbols-outlined text-4xl mb-2 opacity-50">inventory_2</span>
                  <p className="font-semibold text-sm">No se encontraron lotes de monitoreo.</p>
                </div>
              ) : (
                lotesMonitoreo.map((lote) => {
                  const tienePendientes = lote.pendientes > 0

                  return (
                    <div
                      key={lote.id_monitoreo}
                      className="bg-surface-container-lowest/80 backdrop-blur-md rounded-2xl border border-outline-variant/30 p-5 shadow-sm flex flex-col justify-between hover:shadow-md transition-all"
                    >
                      <div className="space-y-3">
                        {/* Cabecera Tarjeta */}
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-extrabold text-sm text-primary">
                            {lote.id_monitoreo}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-container border border-outline-variant/30">
                            {lote.tipoMatriz}
                          </span>
                        </div>

                        {/* Datos del Lote */}
                        <div className="space-y-1.5 text-xs">
                          <div>
                            <span className="text-on-surface-variant text-[10px] uppercase font-bold block">Estación</span>
                            <span className="font-bold text-on-surface">{lote.estacionNombre}</span>
                          </div>
                          <div>
                            <span className="text-on-surface-variant text-[10px] uppercase font-bold block">Muestreador / Responsable</span>
                            <span className="text-on-surface font-medium">{lote.responsableMuestreo}</span>
                          </div>
                          <div>
                            <span className="text-on-surface-variant text-[10px] uppercase font-bold block">Solicitud</span>
                            <span className="text-on-surface font-medium">Radicado: {lote.solicitudRadicado}</span>
                          </div>
                        </div>

                        {/* Barra de Progreso del Lote */}
                        <div className="pt-2 border-t border-outline-variant/20">
                          <div className="flex justify-between items-center text-[11px] font-bold mb-1.5">
                            <span className="text-on-surface-variant">Progreso de Ingreso:</span>
                            <span className="text-primary font-mono">{lote.recibidas}/{lote.totalMuestras}</span>
                          </div>
                          <div className="w-full bg-surface-container rounded-full h-2 overflow-hidden flex">
                            <div
                              style={{ width: `${(lote.recibidas / lote.totalMuestras) * 100}%` }}
                              className="bg-primary h-full transition-all"
                            ></div>
                            <div
                              style={{ width: `${(lote.rechazadas / lote.totalMuestras) * 100}%` }}
                              className="bg-red-500 h-full transition-all"
                            ></div>
                          </div>

                          <div className="flex justify-between text-[10px] text-on-surface-variant mt-1.5">
                            <span className="text-amber-600 font-semibold">{lote.pendientes} pendientes</span>
                            <span className="text-emerald-600 font-semibold">{lote.recibidas} recibidas</span>
                            {lote.rechazadas > 0 && (
                              <span className="text-red-600 font-semibold">{lote.rechazadas} rechazadas</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Botón de Acción */}
                      <div className="pt-4 mt-3 border-t border-outline-variant/30 flex justify-end">
                        {tienePendientes ? (
                          <button
                            onClick={() => handleAbrirRecepcionLote(lote)}
                            className="w-full py-2 bg-primary hover:bg-primary/90 text-on-primary rounded-xl font-bold text-xs shadow-sm shadow-primary/20 transition-all active:scale-95 flex items-center justify-center gap-1.5"
                          >
                            <span className="material-symbols-outlined text-[16px]">move_to_inbox</span>
                            <span>Recibir Lote ({lote.pendientes} pendientes)</span>
                          </button>
                        ) : (
                          <span className="w-full py-2 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl font-bold text-xs flex items-center justify-center gap-1">
                            <span className="material-symbols-outlined text-[16px]">check_circle</span>
                            Lote 100% Recibido
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}

          {/* TAB 3: HISTORIAL Y AUDITORÍA */}
          {activeTab === 'historial' && (
            <section className="bg-surface-container-lowest/80 backdrop-blur-md rounded-2xl border border-outline-variant/30 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-surface-container-low/80 border-b border-outline-variant/30 text-on-surface-variant font-bold uppercase tracking-wider">
                      <th className="p-3.5 pl-5">Código de Muestra</th>
                      <th className="p-3.5">Fecha y Hora Recepción</th>
                      <th className="p-3.5">Receptor (Laboratorio)</th>
                      <th className="p-3.5">Temp. (°C)</th>
                      <th className="p-3.5">Condición Envases</th>
                      <th className="p-3.5">Cadena Custodia</th>
                      <th className="p-3.5">Veredicto</th>
                      <th className="p-3.5 pr-5 text-right">Comprobante</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {muestrasHistorial.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-12 text-center text-on-surface-variant">
                          <span className="material-symbols-outlined text-4xl mb-2 opacity-50">history_toggle_off</span>
                          <p className="font-semibold text-sm">No hay registros de recepción archivados aún.</p>
                        </td>
                      </tr>
                    ) : (
                      muestrasHistorial.map((m) => {
                        const rec = m.metricas?.recepcion || {}

                        return (
                          <tr key={m.id} className="hover:bg-surface-container-low/40 transition-colors">
                            <td className="p-3.5 pl-5 font-mono font-bold">
                              {m.estado === 'rechazada' || rec.veredicto === 'rechazada' ? (
                                <span className="text-red-600 text-xs block">[SIN CÓDIGO ASIGNADO]</span>
                              ) : (
                                <span className="text-primary text-xs block">{m.codigo_interno}</span>
                              )}
                            </td>
                            <td className="p-3.5 text-on-surface font-medium">
                              {rec.fechaRecepcion ? new Date(rec.fechaRecepcion).toLocaleString() : 'N/A'}
                            </td>
                            <td className="p-3.5 text-on-surface">
                              {rec.recibidoPor || 'Personal Lab'}
                            </td>
                            <td className="p-3.5">
                              <span className={`font-mono font-bold px-2 py-0.5 rounded text-xs ${
                                rec.temperatura <= 6 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                              }`}>
                                {rec.temperatura}°C
                              </span>
                            </td>
                            <td className="p-3.5 capitalize text-on-surface">
                              {rec.condicionEnvase?.replace('_', ' ') || 'Conforme'}
                            </td>
                            <td className="p-3.5 text-on-surface">
                              {rec.cadenaCustodiaConforme ? (
                                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                                  <span className="material-symbols-outlined text-[16px]">check</span> Conforme
                                </span>
                              ) : (
                                <span className="text-amber-700 font-semibold flex items-center gap-1">
                                  <span className="material-symbols-outlined text-[16px]">warning</span> Con Obs.
                                </span>
                              )}
                            </td>
                            <td className="p-3.5">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                rec.veredicto === 'aceptada'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : rec.veredicto === 'aceptada_con_desviacion'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-800'
                              }`}>
                                {rec.veredicto?.replace('_', ' ') || 'Aceptada'}
                              </span>
                            </td>
                            <td className="p-3.5 pr-5 text-right">
                              <button
                                onClick={() => handleVerDetalle(m)}
                                className="px-3 py-1 bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 rounded-lg text-primary font-bold text-xs transition-colors flex items-center gap-1 ml-auto"
                              >
                                <span className="material-symbols-outlined text-[16px]">visibility</span>
                                Ver Acta
                              </button>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      {activeTab === 'subcontratacion' && (
        <LimsCrudModule
          collectionName="recepcion_subcontratacion"
          title="Subcontratación Ensayos, Consulta Subcontratación, Administrar Muestras y Elimina Ensayos"
          subtitle="Control de ensayos suministrados externamente por laboratorios aliados acreditados ISO/IEC 17025, cadena de frío y administración de alícuotas"
          isoClause="ISO/IEC 17025:2017 Numeral 6.6 & 7.4"
          createButtonLabel="Registrar Subcontratación / Ajuste Muestra"
          fields={[
            { name: 'codigo', label: 'Código Registro', required: true, placeholder: 'Ej. SUB-2026-019' },
            { name: 'muestra_codigo', label: 'Código Muestra / Alícuota', required: true, placeholder: 'Ej. LIMS-2026-0188' },
            { name: 'parametro_subcontratado', label: 'Parámetro Subcontratado / Ensayo Modificado', required: true, placeholder: 'Ej. Mercurio Total (Hg) por Absorción Atómica Vapor Frío' },
            { name: 'laboratorio_aliado', label: 'Laboratorio Aliado / Destino', required: true, placeholder: 'Ej. Hidroquímica Analítica S.A.S.' },
            { name: 'acreditacion_aliado', label: 'Resolución Acreditación IDEAM / ONAC', required: true, placeholder: 'Ej. Res. IDEAM 1044 Vigente' },
            { name: 'motivo_subcontratacion', label: 'Motivo de Subcontratación / Eliminación Ensayo', type: 'select', required: true, options: ['Parámetro fuera de alcance interno', 'Contingencia por mantenimiento preventivo ICP-OES', 'Capacidad operativa superada', 'Solicitud expresa del cliente', 'Eliminación autorizada de ensayo en muestra'] },
            { name: 'fecha_envio', label: 'Fecha de Remisión', type: 'date', required: true },
            { name: 'temperatura_recepcion_aliado', label: 'Temperatura de Recepción Aliado', required: true, placeholder: 'Ej. 3.4 °C (Conforme)' },
            { name: 'estado', label: 'Estado del Servicio Externo', type: 'select', required: true, options: ['Enviada a Aliado', 'En Análisis Externo', 'Resultado Recibido', 'Ensayo Eliminado con Acta'] },
          ]}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'muestra_codigo', label: 'Muestra' },
            { key: 'parametro_subcontratado', label: 'Parámetro / Operación' },
            { key: 'laboratorio_aliado', label: 'Laboratorio Aliado' },
            { key: 'acreditacion_aliado', label: 'Acreditación' },
            { key: 'motivo_subcontratacion', label: 'Motivo' },
            { key: 'fecha_envio', label: 'F. Envío' },
            { key: 'temperatura_recepcion_aliado', label: 'Temp. Aliado' },
          ]}
        />
      )}

      {/* Modal de Recepción (Individual o Lote) */}
      <ModalRecepcion
        isOpen={modalRecepcionOpen}
        onClose={() => setModalRecepcionOpen(false)}
        muestra={selectedMuestra}
        loteMuestras={loteMuestrasSeleccionadas}
        onSubmit={handleSubmitRecepcion}
        isSubmitting={isSubmitting}
      />

      {/* Modal de Detalle / Comprobante */}
      <ModalDetalleRecepcion
        isOpen={modalDetalleOpen}
        onClose={() => setModalDetalleOpen(false)}
        muestra={muestraDetalle}
      />
    </div>
  )
}
