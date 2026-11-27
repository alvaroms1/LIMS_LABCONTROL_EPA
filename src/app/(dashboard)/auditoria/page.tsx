'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
  getAuditoriaData,
  aprobarMuestraDesdeAuditoria,
  rechazarMuestraDesdeAuditoria,
  resolverSalidaDesdeAuditoria,
  resolverRetesteoDesdeAuditoria,
  autorizarUsuarioDesdeAuditoria,
  cerrarSesionInactivaAdmin,
  asegurarSesionActiva
} from './actions'
import InformeDirectorModal from '@/components/auditoria/InformeDirectorModal'
import DetalleAuditoriaModal from '@/components/auditoria/DetalleAuditoriaModal'

export default function AuditoriaPage() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any>(null)
  const [activeTab, setActiveTab] = useState<'decisiones' | 'aprobaciones' | 'movimientos' | 'eliminaciones' | 'seguridad' | 'sesiones'>('decisiones')
  
  // Filtros de Decisiones de Dirección
  const [periodoFiltro, setPeriodoFiltro] = useState<'semana_actual' | 'semana_pasada' | 'mes_actual' | 'mes_pasado' | 'todo'>('mes_actual')
  const [filtroModulo, setFiltroModulo] = useState<string>('TODOS')
  const [filtroTipoDecision, setFiltroTipoDecision] = useState<string>('TODOS')
  const [busqueda, setBusqueda] = useState('')

  // Filtros de Bitácora de Sesiones (Ingresos y Salidas)
  const [filtroRolSesion, setFiltroRolSesion] = useState<string>('TODOS')
  const [filtroEstadoSesion, setFiltroEstadoSesion] = useState<string>('TODOS')
  const [busquedaSesion, setBusquedaSesion] = useState('')

  // Modales
  const [informeModalOpen, setInformeModalOpen] = useState(false)
  const [detalleModalOpen, setDetalleModalOpen] = useState(false)
  const [selectedDetalle, setSelectedDetalle] = useState<any>(null)
  const [tipoDetalle, setTipoDetalle] = useState<'decision' | 'eliminacion' | 'movimiento'>('decision')

  // Modal de Justificación de Rechazo
  const [rechazoModalOpen, setRechazoModalOpen] = useState(false)
  const [rechazoTarget, setRechazoTarget] = useState<{ tipo: 'muestra' | 'salida' | 'retesteo'; id: string; codigo: string } | null>(null)
  const [motivoRechazo, setMotivoRechazo] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Carga de datos
  async function cargarDatos() {
    setLoading(true)
    try {
      const res = await getAuditoriaData()
      setData(res)
      if (res?.currentUser?.rolEfectivo !== 'admin') {
        setActiveTab('aprobaciones')
      }
    } catch (err) {
      console.error('Error al cargar auditoría:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    async function init() {
      await asegurarSesionActiva()
      await cargarDatos()
    }
    init()
  }, [])

  // Sincronización automática de pestañas desde la URL (?tab=...) o buscador global
  useEffect(() => {
    const validTabs = ['decisiones', 'aprobaciones', 'movimientos', 'eliminaciones', 'seguridad', 'sesiones']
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

  // Filtrado de Decisiones de Dirección según período seleccionado
  const decisionesFiltradas = useMemo(() => {
    if (!data?.decisionesDirector) return []

    const ahora = new Date()
    return data.decisionesDirector.filter((d: any) => {
      const fecha = new Date(d.created_at)

      // Filtro de período
      if (periodoFiltro === 'semana_actual') {
        const diffDias = (ahora.getTime() - fecha.getTime()) / (1000 * 3600 * 24)
        if (diffDias > 7) return false
      } else if (periodoFiltro === 'semana_pasada') {
        const diffDias = (ahora.getTime() - fecha.getTime()) / (1000 * 3600 * 24)
        if (diffDias <= 7 || diffDias > 14) return false
      } else if (periodoFiltro === 'mes_actual') {
        if (fecha.getMonth() !== ahora.getMonth() || fecha.getFullYear() !== ahora.getFullYear()) {
          return false
        }
      } else if (periodoFiltro === 'mes_pasado') {
        const mesPasado = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1)
        if (fecha.getMonth() !== mesPasado.getMonth() || fecha.getFullYear() !== mesPasado.getFullYear()) {
          return false
        }
      }

      // Filtro de módulo
      if (filtroModulo !== 'TODOS' && d.detalles?.modulo !== filtroModulo) {
        return false
      }

      // Filtro de tipo de decisión
      if (filtroTipoDecision !== 'TODOS') {
        const esAprob = d.accion?.includes('APROBACION') || d.detalles?.tipo_decision === 'APROBACION'
        if (filtroTipoDecision === 'APROBADA' && !esAprob) return false
        if (filtroTipoDecision === 'RECHAZADA' && esAprob) return false
      }

      // Búsqueda de texto libre
      if (busqueda.trim()) {
        const q = busqueda.toLowerCase()
        const textoMatch = 
          d.id_monitoreo?.toLowerCase().includes(q) ||
          d.usuario_nombre?.toLowerCase().includes(q) ||
          d.detalles?.entidad_codigo?.toLowerCase().includes(q) ||
          d.detalles?.justificacion?.toLowerCase().includes(q) ||
          d.accion?.toLowerCase().includes(q)
        if (!textoMatch) return false
      }

      return true
    })
  }, [data?.decisionesDirector, periodoFiltro, filtroModulo, filtroTipoDecision, busqueda])

  // Filtrado de Sesiones y Control de Accesos
  const sesionesFiltradas = useMemo(() => {
    if (!data?.sesionesAcceso) return []
    return data.sesionesAcceso.filter((s: any) => {
      if (filtroRolSesion !== 'TODOS' && s.usuario_rol?.toLowerCase() !== filtroRolSesion.toLowerCase()) {
        return false
      }
      if (filtroEstadoSesion !== 'TODOS' && s.estado !== filtroEstadoSesion) {
        return false
      }
      if (busquedaSesion.trim()) {
        const q = busquedaSesion.toLowerCase()
        const match =
          s.usuario_nombre?.toLowerCase().includes(q) ||
          s.email?.toLowerCase().includes(q) ||
          s.sesion_id?.toLowerCase().includes(q) ||
          s.ip_address?.toLowerCase().includes(q)
        if (!match) return false
      }
      return true
    })
  }, [data?.sesionesAcceso, filtroRolSesion, filtroEstadoSesion, busquedaSesion])

  const sesionesActivasCount = (data?.sesionesAcceso || []).filter((s: any) => s.estado === 'activa').length

  async function handleCerrarSesionAdmin(sesionId: string) {
    if (!window.confirm('¿Desea forzar el cierre de esta sesión? Se registrará la fecha y hora actual de desconexión.')) return
    setSubmitting(true)
    try {
      const res = await cerrarSesionInactivaAdmin(sesionId)
      if (res.success) {
        await cargarDatos()
      } else {
        alert(res.error)
      }
    } finally {
      setSubmitting(false)
    }
  }

  // KPIs del período
  const totalDecisionesPeriodo = decisionesFiltradas.length
  const totalAprobadasPeriodo = decisionesFiltradas.filter((d: any) => 
    d.accion?.includes('APROBACION') || d.detalles?.tipo_decision === 'APROBACION'
  ).length
  const totalRechazadasPeriodo = totalDecisionesPeriodo - totalAprobadasPeriodo
  const porcentajeAprobadas = totalDecisionesPeriodo > 0 ? Math.round((totalAprobadasPeriodo / totalDecisionesPeriodo) * 100) : 100

  // Total de aprobaciones pendientes
  const totalPendientesAprobacion = (
    (data?.aprobacionesPendientes?.muestras?.length || 0) +
    (data?.aprobacionesPendientes?.salidasKardex?.length || 0) +
    (data?.aprobacionesPendientes?.retesteos?.length || 0) +
    (data?.aprobacionesPendientes?.usuarios?.length || 0)
  )

  // Acciones de Aprobación Directa
  async function handleAprobarMuestra(muestraId: string, codigo: string) {
    if (!window.confirm(`¿Confirma la aprobación definitiva y autorización de la muestra ${codigo}? Esta acción quedará sellada para auditoría ISO 17025.`)) return
    setSubmitting(true)
    try {
      const res = await aprobarMuestraDesdeAuditoria(muestraId)
      if (res.success) {
        await cargarDatos()
      } else {
        alert('Error: ' + res.error)
      }
    } finally {
      setSubmitting(false)
    }
  }

  function handleAbrirRechazo(tipo: 'muestra' | 'salida' | 'retesteo', id: string, codigo: string) {
    setRechazoTarget({ tipo, id, codigo })
    setMotivoRechazo('')
    setRechazoModalOpen(true)
  }

  async function handleConfirmarRechazo() {
    if (!rechazoTarget) return
    if (!motivoRechazo.trim() || motivoRechazo.trim().length < 5) {
      alert('Debe ingresar un motivo técnico justificado (mínimo 5 caracteres) para cumplir con el control de calidad ISO 17025.')
      return
    }

    setSubmitting(true)
    try {
      if (rechazoTarget.tipo === 'muestra') {
        const res = await rechazarMuestraDesdeAuditoria(rechazoTarget.id, motivoRechazo)
        if (!res.success) alert('Error: ' + res.error)
      } else if (rechazoTarget.tipo === 'salida') {
        const res = await resolverSalidaDesdeAuditoria(rechazoTarget.id, false, motivoRechazo)
        if (!res.success) alert('Error: ' + res.error)
      } else if (rechazoTarget.tipo === 'retesteo') {
        const res = await resolverRetesteoDesdeAuditoria(rechazoTarget.id, false, motivoRechazo)
        if (!res.success) alert('Error: ' + res.error)
      }
      setRechazoModalOpen(false)
      await cargarDatos()
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResolverSalida(kardexId: string, aprobar: boolean) {
    if (aprobar) {
      if (!window.confirm('¿Confirma la autorización de salida de almacén para este insumo?')) return
      setSubmitting(true)
      try {
        const res = await resolverSalidaDesdeAuditoria(kardexId, true)
        if (res.success) await cargarDatos()
        else alert('Error: ' + res.error)
      } finally {
        setSubmitting(false)
      }
    } else {
      handleAbrirRechazo('salida', kardexId, `KDX-${kardexId.slice(0, 8)}`)
    }
  }

  async function handleResolverRetesteo(retesteoId: string, aprobar: boolean) {
    if (aprobar) {
      if (!window.confirm('¿Confirma la aprobación del retesteo y extensión de vigencia del insumo?')) return
      setSubmitting(true)
      try {
        const res = await resolverRetesteoDesdeAuditoria(retesteoId, true)
        if (res.success) await cargarDatos()
        else alert('Error: ' + res.error)
      } finally {
        setSubmitting(false)
      }
    } else {
      handleAbrirRechazo('retesteo', retesteoId, `RET-${retesteoId.slice(0, 8)}`)
    }
  }

  async function handleAutorizarUsuario(usuarioId: string, email: string) {
    const rol = window.prompt(`Asigne el rol para autorizar a ${email} (analista, coordinador, operador, director):`, 'analista')
    if (!rol) return
    setSubmitting(true)
    try {
      const res = await autorizarUsuarioDesdeAuditoria(usuarioId, rol.trim().toLowerCase())
      if (res.success) await cargarDatos()
      else alert('Error: ' + res.error)
    } finally {
      setSubmitting(false)
    }
  }

  // Nombre legible del período para el informe
  const nombrePeriodoTexto = useMemo(() => {
    if (periodoFiltro === 'semana_actual') return 'Semana Actual (Últimos 7 días)'
    if (periodoFiltro === 'semana_pasada') return 'Semana Pasada'
    if (periodoFiltro === 'mes_actual') {
      const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
      const ahora = new Date()
      return `Mes de ${meses[ahora.getMonth()]} ${ahora.getFullYear()}`
    }
    if (periodoFiltro === 'mes_pasado') return 'Mes Anterior'
    return 'Histórico Completo'
  }, [periodoFiltro])

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <span className="material-symbols-outlined text-4xl text-primary animate-spin">progress_activity</span>
        <p className="text-sm font-bold text-on-surface-variant">Cargando bitácora de auditoría y decisiones...</p>
      </div>
    )
  }

  if (!data?.authorized) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] bg-surface-container-low rounded-3xl border border-outline-variant p-10 text-center max-w-xl mx-auto my-12 shadow-sm">
        <div className="p-4 bg-status-error/10 text-status-error rounded-2xl mb-4">
          <span className="material-symbols-outlined text-5xl">gpp_bad</span>
        </div>
        <h2 className="text-xl font-black text-on-surface">Acceso Restringido</h2>
        <p className="text-sm text-on-surface-variant mt-2 max-w-md">
          Este módulo está reservado exclusivamente para la <strong>Dirección Técnica</strong> y la <strong>Administración</strong> del LIMS EPA Cartagena. No está disponible para roles operativos o de consulta.
        </p>
      </div>
    )
  }

  const esDirector = data?.currentUser?.rolEfectivo === 'director'
  const esAdmin = data?.currentUser?.rolReal === 'admin'

  return (
    <div className="flex flex-col gap-6 pb-16">
      
      {/* HEADER PRINCIPAL */}
      <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant p-6 sm:p-8 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <span className="bg-primary/10 text-primary border border-primary/20 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
              <span className="material-symbols-outlined text-sm">verified_user</span>
              Gobernanza & Auditoría Forense
            </span>
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full text-xs font-bold font-mono">
              ISO/IEC 17025:2017 • ONAC & IDEAM
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-on-surface tracking-tight">
            Auditoría General y Control de Decisiones
          </h1>
          <p className="text-sm text-on-surface-variant mt-1 max-w-2xl">
            Trazabilidad inmutable de veredictos, autorizaciones de Dirección Técnica, movimientos de custodia y rendición de cuentas institucional.
          </p>
        </div>

        {/* IDENTIFICACIÓN DEL ACTUANTE */}
        <div className="bg-surface-container-low p-4 rounded-2xl border border-outline-variant/60 flex items-center gap-4 shrink-0">
          <div className={`p-3 rounded-xl text-white ${esDirector ? 'bg-amber-600' : 'bg-primary'}`}>
            <span className="material-symbols-outlined text-2xl">
              {esDirector ? 'account_circle' : 'admin_panel_settings'}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block">
              Sesión Activa
            </span>
            <p className="font-bold text-sm text-on-surface">{data?.currentUser?.nombre}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className={`text-[11px] font-extrabold uppercase px-2 py-0.5 rounded ${
                esDirector ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
              }`}>
                Rol: {data?.currentUser?.rolEfectivo}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* TABS DE NAVEGACIÓN */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-outline-variant/40 custom-scrollbar">
        {esAdmin && (
          <button
            onClick={() => setActiveTab('decisiones')}
            className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'decisiones'
                ? 'bg-primary text-on-primary shadow-md scale-[1.02]'
                : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-lg">shield_person</span>
            Decisiones de Dirección ("¿Quién vigila al que vigila?")
          </button>
        )}

        <button
          onClick={() => setActiveTab('aprobaciones')}
          className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap relative ${
            activeTab === 'aprobaciones'
              ? 'bg-primary text-on-primary shadow-md scale-[1.02]'
              : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-lg">approval_delegation</span>
          Bandeja de Aprobaciones del Director
          {totalPendientesAprobacion > 0 && (
            <span className="bg-amber-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full ml-1 animate-pulse">
              {totalPendientesAprobacion}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('movimientos')}
          className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'movimientos'
              ? 'bg-primary text-on-primary shadow-md scale-[1.02]'
              : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-lg">swap_horiz</span>
          Movimientos & Custodia (Entradas/Salidas)
        </button>

        <button
          onClick={() => setActiveTab('eliminaciones')}
          className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'eliminaciones'
              ? 'bg-primary text-on-primary shadow-md scale-[1.02]'
              : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-lg">delete_sweep</span>
          Eliminaciones Críticas
        </button>

        <button
          onClick={() => setActiveTab('seguridad')}
          className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'seguridad'
              ? 'bg-primary text-on-primary shadow-md scale-[1.02]'
              : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-lg">badge</span>
          Permisos & Personal
        </button>

        <button
          onClick={() => setActiveTab('sesiones')}
          className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap relative ${
            activeTab === 'sesiones'
              ? 'bg-primary text-on-primary shadow-md scale-[1.02]'
              : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-lg">history_toggle_off</span>
          Ingresos y Salidas (Sesiones & Horas de Uso)
          {sesionesActivasCount > 0 && (
            <span className="bg-emerald-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full ml-1 animate-pulse">
              {sesionesActivasCount} en línea
            </span>
          )}
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: DECISIONES DE DIRECCIÓN (RENDICIÓN DE CUENTAS / ¿QUIÉN VIGILA AL QUE VIGILA?) */}
      {/* ========================================================================= */}
      {activeTab === 'decisiones' && esAdmin && (
        <div className="flex flex-col gap-6">
          
          {/* BARRA DE FILTROS TEMPORALES Y BOTÓN DE INFORME */}
          <div className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
            
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold text-on-surface-variant flex items-center gap-1.5">
                <span className="material-symbols-outlined text-base">calendar_month</span>
                Período Auditado:
              </span>
              <div className="flex flex-wrap gap-1.5 bg-surface-container-low p-1 rounded-2xl border border-outline-variant/40">
                <button
                  onClick={() => setPeriodoFiltro('semana_actual')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    periodoFiltro === 'semana_actual' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Semana Actual
                </button>
                <button
                  onClick={() => setPeriodoFiltro('semana_pasada')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    periodoFiltro === 'semana_pasada' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Semana Pasada
                </button>
                <button
                  onClick={() => setPeriodoFiltro('mes_actual')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    periodoFiltro === 'mes_actual' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Mes Actual
                </button>
                <button
                  onClick={() => setPeriodoFiltro('mes_pasado')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    periodoFiltro === 'mes_pasado' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Mes Pasado
                </button>
                <button
                  onClick={() => setPeriodoFiltro('todo')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    periodoFiltro === 'todo' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Todo
                </button>
              </div>
            </div>

            {/* BOTÓN GENERADOR DE INFORME OFICIAL */}
            <button
              onClick={() => setInformeModalOpen(true)}
              className="flex items-center justify-center gap-2.5 px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-xs sm:text-sm font-bold transition-all shadow-md active:scale-95 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-primary text-lg">picture_as_pdf</span>
              Generar Informe de Dirección (PDF / Imprimir)
            </button>
          </div>

          {/* TARJETAS KPI DE DIRECCIÓN */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            <div className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                  Total Decisiones
                </span>
                <p className="text-3xl font-black text-on-surface mt-1 font-mono">
                  {totalDecisionesPeriodo}
                </p>
                <span className="text-xs text-on-surface-variant mt-0.5 block">{nombrePeriodoTexto}</span>
              </div>
              <div className="p-3.5 bg-blue-500/10 text-blue-600 rounded-2xl">
                <span className="material-symbols-outlined text-3xl">fact_check</span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Aprobadas
                </span>
                <p className="text-3xl font-black text-emerald-700 mt-1 font-mono">
                  {totalAprobadasPeriodo}
                </p>
                <span className="text-xs font-bold text-emerald-600 mt-0.5 block">
                  {porcentajeAprobadas}% de conformidad
                </span>
              </div>
              <div className="p-3.5 bg-emerald-500/10 text-emerald-600 rounded-2xl">
                <span className="material-symbols-outlined text-3xl">check_circle</span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  Rechazos / Devueltas
                </span>
                <p className="text-3xl font-black text-amber-700 mt-1 font-mono">
                  {totalRechazadasPeriodo}
                </p>
                <span className="text-xs font-bold text-amber-600 mt-0.5 block">
                  {100 - porcentajeAprobadas}% no conformes
                </span>
              </div>
              <div className="p-3.5 bg-amber-500/10 text-amber-600 rounded-2xl">
                <span className="material-symbols-outlined text-3xl">warning</span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
                  Seguridad Forense
                </span>
                <p className="text-2xl font-black text-purple-800 mt-1 font-mono">
                  SHA-256
                </p>
                <span className="text-[10px] text-purple-600 font-bold mt-0.5 block">
                  Inmutable • Sin repudio
                </span>
              </div>
              <div className="p-3.5 bg-purple-500/10 text-purple-600 rounded-2xl">
                <span className="material-symbols-outlined text-3xl">enhanced_encryption</span>
              </div>
            </div>

          </div>

          {/* FILTROS SECUNDARIOS Y BÚSQUEDA */}
          <div className="bg-surface-container-lowest p-4 rounded-3xl border border-outline-variant shadow-sm flex flex-col md:flex-row gap-3 items-center">
            <div className="relative flex-1 w-full">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg">search</span>
              <input
                type="text"
                placeholder="Buscar por código de muestra, reactivo, justificación, director..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full bg-surface-container-low pl-10 pr-4 py-2.5 rounded-2xl text-xs text-on-surface border border-outline-variant/60 outline-none focus:border-primary transition-all"
              />
            </div>

            <div className="flex gap-2 w-full md:w-auto">
              <select
                value={filtroModulo}
                onChange={(e) => setFiltroModulo(e.target.value)}
                className="bg-surface-container-low px-3 py-2.5 rounded-2xl text-xs font-bold text-on-surface border border-outline-variant/60 outline-none cursor-pointer"
              >
                <option value="TODOS">Módulo: Todos</option>
                <option value="ENSAYOS">Ensayos y Resultados</option>
                <option value="INVENTARIO">Inventario (Kardex)</option>
                <option value="RETESTEOS">Retesteos de Insumos</option>
                <option value="USUARIOS">Usuarios y Personal</option>
              </select>

              <select
                value={filtroTipoDecision}
                onChange={(e) => setFiltroTipoDecision(e.target.value)}
                className="bg-surface-container-low px-3 py-2.5 rounded-2xl text-xs font-bold text-on-surface border border-outline-variant/60 outline-none cursor-pointer"
              >
                <option value="TODOS">Decisión: Todas</option>
                <option value="APROBADA">Solo Aprobadas</option>
                <option value="RECHAZADA">Solo Rechazadas</option>
              </select>
            </div>
          </div>

          {/* TABLA PRINCIPAL DE DECISIONES DE DIRECCIÓN */}
          <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden">
            <div className="p-5 border-b border-outline-variant flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-on-surface">Bitácora de Decisiones y Resoluciones de Dirección</h3>
                <p className="text-xs text-on-surface-variant">Cada registro contiene la justificación obligatoria y sello criptográfico</p>
              </div>
              <span className="text-xs font-bold text-on-surface-variant">
                Mostrando {decisionesFiltradas.length} de {data?.decisionesDirector?.length || 0}
              </span>
            </div>

            {decisionesFiltradas.length === 0 ? (
              <div className="p-12 text-center text-on-surface-variant flex flex-col items-center gap-3">
                <span className="material-symbols-outlined text-4xl text-outline-variant">gavel</span>
                <p className="text-sm font-medium">No se encontraron decisiones registradas en este período o filtro.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-container-low/70 border-b border-outline-variant text-[11px] font-bold text-on-surface-variant uppercase">
                    <tr>
                      <th className="py-3 px-4">Fecha y Hora</th>
                      <th className="py-3 px-4">Módulo / Objeto</th>
                      <th className="py-3 px-4">Veredicto</th>
                      <th className="py-3 px-4">Actuante</th>
                      <th className="py-3 px-4">Justificación Técnica</th>
                      <th className="py-3 px-4 text-center">Firma Digital</th>
                      <th className="py-3 px-4 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/30">
                    {decisionesFiltradas.map((d: any) => {
                      const esAprobado = d.accion?.includes('APROBACION') || d.detalles?.tipo_decision === 'APROBACION'
                      const fechaFormat = new Date(d.created_at).toLocaleString('es-CO', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })
                      const hashCorto = d.firma_digital ? d.firma_digital.replace('SHA256:', '').slice(0, 10) + '...' : 'N/A'

                      return (
                        <tr key={d.id} className="hover:bg-surface-container-low/40 transition-colors">
                          <td className="py-3 px-4 font-mono text-[11px] text-on-surface-variant whitespace-nowrap">
                            {fechaFormat}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-bold text-on-surface block text-xs">
                              {d.detalles?.entidad_codigo || d.id_monitoreo}
                            </span>
                            <span className="text-[10px] text-on-surface-variant uppercase font-mono">
                              {d.detalles?.modulo || 'SISTEMA'}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                              esAprobado
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${esAprobado ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                              {esAprobado ? 'Aprobado' : 'Rechazado'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-on-surface whitespace-nowrap">
                            <span className="font-bold block text-xs">{d.usuario_nombre}</span>
                            <span className="text-[10px] text-on-surface-variant capitalize">
                              {d.usuario_rol} {d.detalles?.es_simulacion ? '(Simulación)' : ''}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-on-surface-variant text-[11px] max-w-xs truncate" title={d.detalles?.justificacion || d.accion}>
                            {d.detalles?.justificacion || d.accion}
                          </td>
                          <td className="py-3 px-4 text-center font-mono text-[10px] text-primary whitespace-nowrap">
                            <span className="bg-primary/5 px-2 py-1 rounded-lg border border-primary/20" title={d.firma_digital}>
                              {hashCorto}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              onClick={() => {
                                setSelectedDetalle(d)
                                setTipoDetalle('decision')
                                setDetalleModalOpen(true)
                              }}
                              className="px-3 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-primary font-bold text-xs transition-all cursor-pointer active:scale-95"
                            >
                              Ver Expediente
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: BANDEJA DE APROBACIONES PENDIENTES DEL DIRECTOR */}
      {/* ========================================================================= */}
      {activeTab === 'aprobaciones' && (
        <div className="flex flex-col gap-6">

          <div className="bg-blue-50/60 border border-blue-200 p-4 rounded-3xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-blue-700 text-2xl">info</span>
              <div>
                <h4 className="font-bold text-xs text-blue-900">Centro de Autorización del Director Técnico</h4>
                <p className="text-[11px] text-blue-800">
                  Todas las acciones ejecutadas en esta bandeja se firman automáticamente y se asocian al expediente de auditoría ISO/IEC 17025.
                </p>
              </div>
            </div>
            {!esDirector && (
              <span className="bg-amber-100 text-amber-800 text-xs font-bold px-3 py-1.5 rounded-xl border border-amber-200 whitespace-nowrap">
                Modo Observador (Solo el Director puede firmar)
              </span>
            )}
          </div>

          {/* 1. Muestras Completadas Pendientes de Aprobación */}
          <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden">
            <div className="p-5 border-b border-outline-variant flex items-center justify-between bg-surface-container-low/40">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-primary text-xl">biotech</span>
                <h3 className="font-bold text-sm text-on-surface">Ensayos de Laboratorio por Autorizar</h3>
              </div>
              <span className="bg-primary/10 text-primary font-bold text-xs px-2.5 py-1 rounded-full">
                {data?.aprobacionesPendientes?.muestras?.length || 0} pendientes
              </span>
            </div>

            {(!data?.aprobacionesPendientes?.muestras || data.aprobacionesPendientes.muestras.length === 0) ? (
              <div className="p-8 text-center text-on-surface-variant text-xs">
                No hay muestras completadas pendientes de autorización de Dirección.
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/30">
                {data.aprobacionesPendientes.muestras.map((m: any) => (
                  <div key={m.id} className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-surface-container-low/30 transition-colors">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono font-bold text-primary text-sm">{m.codigo_interno || m.id_monitoreo}</span>
                        <span className="text-xs bg-surface-container px-2 py-0.5 rounded font-bold text-on-surface-variant">
                          {m.estaciones_monitoreo?.nombre || 'Estación'}
                        </span>
                        <span className="text-[11px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-bold border border-blue-200">
                          {m.estaciones_monitoreo?.tipo_matriz || 'AGUA'}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant">
                        Analista: <strong className="text-on-surface">{m.usuarios?.nombre_completo || 'Analista'}</strong> • Fecha: {new Date(m.fecha_recoleccion).toLocaleDateString('es-CO')}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleAprobarMuestra(m.id, m.codigo_interno || m.id_monitoreo)}
                        disabled={submitting}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        Aprobar y Liberar
                      </button>
                      <button
                        onClick={() => handleAbrirRechazo('muestra', m.id, m.codigo_interno || m.id_monitoreo)}
                        disabled={submitting}
                        className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        Rechazar / Devolver
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Salidas de Almacén / Kardex Pendientes */}
          <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden">
            <div className="p-5 border-b border-outline-variant flex items-center justify-between bg-surface-container-low/40">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-amber-600 text-xl">inventory_2</span>
                <h3 className="font-bold text-sm text-on-surface">Salidas de Reactivos e Insumos por Autorizar</h3>
              </div>
              <span className="bg-amber-100 text-amber-800 font-bold text-xs px-2.5 py-1 rounded-full">
                {data?.aprobacionesPendientes?.salidasKardex?.length || 0} pendientes
              </span>
            </div>

            {(!data?.aprobacionesPendientes?.salidasKardex || data.aprobacionesPendientes.salidasKardex.length === 0) ? (
              <div className="p-8 text-center text-on-surface-variant text-xs">
                No hay solicitudes de salida de almacén pendientes.
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/30">
                {data.aprobacionesPendientes.salidasKardex.map((k: any) => (
                  <div key={k.id} className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-surface-container-low/30 transition-colors">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-on-surface text-sm">{k.inventario?.nombre}</span>
                        <span className="font-mono text-xs text-on-surface-variant">({k.inventario?.codigo_interno})</span>
                        <span className="bg-amber-100 text-amber-900 font-bold text-xs px-2 py-0.5 rounded font-mono">
                          Cantidad: {k.cantidad} {k.inventario?.unidad_medida || 'u'}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant">
                        Solicitado por: <strong className="text-on-surface">{k.solicitante_info?.nombre_completo}</strong> • Propósito: <em>{k.proposito || 'Análisis'}</em>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleResolverSalida(k.id, true)}
                        disabled={submitting}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        Autorizar Salida
                      </button>
                      <button
                        onClick={() => handleResolverSalida(k.id, false)}
                        disabled={submitting}
                        className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        Rechazar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Retesteos de Reactivos Pendientes */}
          <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden">
            <div className="p-5 border-b border-outline-variant flex items-center justify-between bg-surface-container-low/40">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-purple-600 text-xl">science</span>
                <h3 className="font-bold text-sm text-on-surface">Retesteos de Reactivos por Dictaminar</h3>
              </div>
              <span className="bg-purple-100 text-purple-800 font-bold text-xs px-2.5 py-1 rounded-full">
                {data?.aprobacionesPendientes?.retesteos?.length || 0} pendientes
              </span>
            </div>

            {(!data?.aprobacionesPendientes?.retesteos || data.aprobacionesPendientes.retesteos.length === 0) ? (
              <div className="p-8 text-center text-on-surface-variant text-xs">
                No hay retesteos analíticos pendientes de evaluación.
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/30">
                {data.aprobacionesPendientes.retesteos.map((r: any) => (
                  <div key={r.id} className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-surface-container-low/30 transition-colors">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-on-surface text-sm">{r.inventario?.nombre}</span>
                        <span className="font-mono text-xs text-on-surface-variant">Lote: {r.inventario?.lote || 'N/A'}</span>
                      </div>
                      <p className="text-xs text-on-surface-variant">
                        Proceso: {r.descripcion_proceso} • Ensayo: {r.fecha_ensayo} • Ejecutó: {r.ejecutor_nombre}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleResolverRetesteo(r.id, true)}
                        disabled={submitting}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        Aprobar Vigencia
                      </button>
                      <button
                        onClick={() => handleResolverRetesteo(r.id, false)}
                        disabled={submitting}
                        className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        Rechazar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4. Nuevos Usuarios Pendientes de Autorización */}
          <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden">
            <div className="p-5 border-b border-outline-variant flex items-center justify-between bg-surface-container-low/40">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-blue-600 text-xl">group_add</span>
                <h3 className="font-bold text-sm text-on-surface">Usuarios Pendientes de Alta en el Sistema</h3>
              </div>
              <span className="bg-blue-100 text-blue-800 font-bold text-xs px-2.5 py-1 rounded-full">
                {data?.aprobacionesPendientes?.usuarios?.length || 0} pendientes
              </span>
            </div>

            {(!data?.aprobacionesPendientes?.usuarios || data.aprobacionesPendientes.usuarios.length === 0) ? (
              <div className="p-8 text-center text-on-surface-variant text-xs">
                No hay solicitudes de registro de usuarios pendientes.
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/30">
                {data.aprobacionesPendientes.usuarios.map((u: any) => (
                  <div key={u.id} className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-surface-container-low/30 transition-colors">
                    <div>
                      <span className="font-bold text-on-surface text-sm block">{u.nombre_completo || u.email}</span>
                      <p className="text-xs text-on-surface-variant">
                        Correo: {u.email} • Registrado: {new Date(u.created_at).toLocaleDateString('es-CO')}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleAutorizarUsuario(u.id, u.email)}
                        disabled={submitting}
                        className="px-4 py-2 bg-primary hover:bg-primary-container text-on-primary rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        Autorizar Cuenta
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: HISTORIAL DE MOVIMIENTOS Y CUSTODIA (KARDEX ENTRADAS / SALIDAS) */}
      {/* ========================================================================= */}
      {activeTab === 'movimientos' && (
        <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden">
          <div className="p-5 border-b border-outline-variant flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-on-surface">Registro de Movimientos de Inventario y Custodia</h3>
              <p className="text-xs text-on-surface-variant">Trazabilidad completa de entradas, salidas, mermas y aprobaciones</p>
            </div>
            <span className="text-xs font-bold text-on-surface-variant">
              {data?.historialMovimientos?.length || 0} movimientos registrados
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-container-low/70 border-b border-outline-variant text-[11px] font-bold text-on-surface-variant uppercase">
                <tr>
                  <th className="py-3 px-4">Fecha y Hora</th>
                  <th className="py-3 px-4">Insumo / Reactivo</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Cantidad</th>
                  <th className="py-3 px-4">Solicitante</th>
                  <th className="py-3 px-4">Aprobación</th>
                  <th className="py-3 px-4">Propósito</th>
                  <th className="py-3 px-4 text-right">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30">
                {(data?.historialMovimientos || []).map((m: any) => (
                  <tr key={m.id} className="hover:bg-surface-container-low/40 transition-colors">
                    <td className="py-3 px-4 font-mono text-[11px] text-on-surface-variant whitespace-nowrap">
                      {m.fecha} {m.hora ? `(${m.hora})` : ''}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-bold text-on-surface block">{m.inventario?.nombre || 'Insumo'}</span>
                      <span className="text-[10px] text-on-surface-variant font-mono">{m.inventario?.codigo_interno || 'N/A'}</span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        m.tipo_movimiento === 'entrada' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {m.tipo_movimiento}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-on-surface whitespace-nowrap">
                      {m.cantidad} {m.inventario?.unidad_medida || 'u'}
                    </td>
                    <td className="py-3 px-4 text-on-surface whitespace-nowrap">
                      {m.solicitante_info?.nombre_completo || 'N/A'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        m.estado === 'aprobada' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                        m.estado === 'pendiente' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                        'bg-red-50 text-red-700 border border-red-200'
                      }`}>
                        {m.estado}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-on-surface-variant text-[11px] max-w-xs truncate" title={m.proposito || m.notas}>
                      {m.proposito || m.notas || 'Sin descripción'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => {
                          setSelectedDetalle(m)
                          setTipoDetalle('movimiento')
                          setDetalleModalOpen(true)
                        }}
                        className="px-3 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-primary font-bold text-xs transition-all cursor-pointer"
                      >
                        Ver Ficha
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: ELIMINACIONES CRÍTICAS (AUDITORÍA DE ELIMINACIONES ISO 17025) */}
      {/* ========================================================================= */}
      {activeTab === 'eliminaciones' && (
        <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden">
          <div className="p-5 border-b border-outline-variant flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-on-surface">Bitácora Forense de Eliminaciones Críticas</h3>
              <p className="text-xs text-on-surface-variant">Conforme a ISO 17025, ningún dato se destruye sin motivo registrado y respaldo JSON</p>
            </div>
            <span className="text-xs font-bold text-on-surface-variant">
              {data?.eliminaciones?.length || 0} eliminaciones registradas
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-container-low/70 border-b border-outline-variant text-[11px] font-bold text-on-surface-variant uppercase">
                <tr>
                  <th className="py-3 px-4">Fecha y Hora</th>
                  <th className="py-3 px-4">Tabla / Módulo</th>
                  <th className="py-3 px-4">Registro Afectado</th>
                  <th className="py-3 px-4">Eliminado Por</th>
                  <th className="py-3 px-4">Motivo Obligatorio</th>
                  <th className="py-3 px-4 text-right">Detalle Forense</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30">
                {(data?.eliminaciones || []).map((e: any) => (
                  <tr key={e.id} className="hover:bg-surface-container-low/40 transition-colors">
                    <td className="py-3 px-4 font-mono text-[11px] text-on-surface-variant whitespace-nowrap">
                      {new Date(e.fecha_eliminacion).toLocaleString('es-CO')}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-bold uppercase font-mono text-xs text-on-surface">{e.tabla_afectada}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-primary whitespace-nowrap">
                      {e.registro_id}
                    </td>
                    <td className="py-3 px-4 text-on-surface whitespace-nowrap">
                      <span className="font-bold block">{e.usuario_info?.nombre_completo}</span>
                      <span className="text-[10px] text-on-surface-variant capitalize">{e.usuario_info?.rol}</span>
                    </td>
                    <td className="py-3 px-4 text-status-error font-medium text-[11px] max-w-sm">
                      "{e.motivo}"
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => {
                          setSelectedDetalle(e)
                          setTipoDetalle('eliminacion')
                          setDetalleModalOpen(true)
                        }}
                        className="px-3 py-1.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-primary font-bold text-xs transition-all cursor-pointer"
                      >
                        Inspeccionar JSON
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: PERMISOS Y SEGURIDAD DE USUARIOS */}
      {/* ========================================================================= */}
      {activeTab === 'seguridad' && (
        <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden">
          <div className="p-5 border-b border-outline-variant flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-on-surface">Control de Privilegios, Roles y Competencia Técnica</h3>
              <p className="text-xs text-on-surface-variant">ISO/IEC 17025 Cláusula 6.2 (Autorización formal y roles del personal)</p>
            </div>
            <span className="text-xs font-bold text-on-surface-variant">
              {data?.usuarios?.length || 0} usuarios en el sistema
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-container-low/70 border-b border-outline-variant text-[11px] font-bold text-on-surface-variant uppercase">
                <tr>
                  <th className="py-3 px-4">Usuario</th>
                  <th className="py-3 px-4">Correo Electrónico</th>
                  <th className="py-3 px-4">Rol en LIMS</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4">Fecha de Alta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30">
                {(data?.usuarios || []).map((u: any) => (
                  <tr key={u.id} className="hover:bg-surface-container-low/40 transition-colors">
                    <td className="py-3 px-4 font-bold text-on-surface">
                      {u.nombre_completo || 'Sin nombre'}
                    </td>
                    <td className="py-3 px-4 font-mono text-on-surface-variant">
                      {u.email}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase ${
                        u.rol === 'director' ? 'bg-amber-100 text-amber-800 border border-amber-300' :
                        u.rol === 'admin' ? 'bg-purple-100 text-purple-800 border border-purple-300' :
                        u.rol === 'coordinador' ? 'bg-blue-100 text-blue-800 border border-blue-300' :
                        'bg-slate-100 text-slate-800 border border-slate-300'
                      }`}>
                        {u.rol}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        u.estado === 'autorizado' || u.estado === 'activo'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {u.estado}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-on-surface-variant font-mono">
                      {new Date(u.created_at).toLocaleDateString('es-CO')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 6: CONTROL DE INGRESOS Y SALIDAS (SESIONES & HORAS DE USO - ISO 17025) */}
      {/* ========================================================================= */}
      {activeTab === 'sesiones' && (
        <div className="flex flex-col gap-6">

          {/* BANNER NORMATIVO Y DE PERMISOS */}
          <div className="bg-slate-900 text-white p-5 rounded-3xl border border-slate-800 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="p-3 bg-primary/20 text-primary rounded-2xl shrink-0">
                <span className="material-symbols-outlined text-2xl">security</span>
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <h3 className="font-bold text-sm tracking-wide">
                    Bitácora de Ingresos, Salidas y Horas de Uso del Personal
                  </h3>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-mono font-bold px-2 py-0.5 rounded border border-emerald-500/30">
                    ISO/IEC 17025:2017 Cláusula 7.11
                  </span>
                </div>
                <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">
                  Registro inalterable de autenticación individual. <strong className="text-white">Regla de Gobernanza:</strong> Esta bitácora es de <em>solo lectura estricta e inmutable</em> para el Director y todos los usuarios operativos. Únicamente el <strong className="text-amber-400">Rol ADMIN</strong> posee facultades técnicas de mantenimiento para cierre de sesiones inactivas.
                </p>
              </div>
            </div>

            <div className="shrink-0 flex items-center gap-2">
              <span className={`text-xs font-bold px-3 py-1.5 rounded-xl border ${
                esAdmin 
                  ? 'bg-purple-900/60 text-purple-200 border-purple-700' 
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}>
                {esAdmin ? 'Permiso: Admin (Mantenimiento Habilitado)' : 'Permiso: Solo Lectura Inmutable'}
              </span>
            </div>
          </div>

          {/* TARJETAS KPI DE SESIONES */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            <div className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Sesiones Activas Ahora
                </span>
                <p className="text-3xl font-black text-emerald-700 mt-1 font-mono flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-emerald-500 animate-ping inline-block"></span>
                  {sesionesActivasCount}
                </p>
                <span className="text-xs text-emerald-600 font-medium mt-0.5 block">Usuarios conectados</span>
              </div>
              <div className="p-3.5 bg-emerald-500/10 text-emerald-600 rounded-2xl">
                <span className="material-symbols-outlined text-3xl">wifi_tethering</span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                  Total de Ingresos
                </span>
                <p className="text-3xl font-black text-on-surface mt-1 font-mono">
                  {data?.sesionesAcceso?.length || 0}
                </p>
                <span className="text-xs text-on-surface-variant mt-0.5 block">Eventos de autenticación</span>
              </div>
              <div className="p-3.5 bg-primary/10 text-primary rounded-2xl">
                <span className="material-symbols-outlined text-3xl">login</span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  Control Temporal
                </span>
                <p className="text-2xl font-black text-blue-800 mt-1 font-mono">
                  Exacto
                </p>
                <span className="text-xs text-blue-600 font-medium mt-0.5 block">Segundos y horas de uso</span>
              </div>
              <div className="p-3.5 bg-blue-500/10 text-blue-600 rounded-2xl">
                <span className="material-symbols-outlined text-3xl">timer</span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
                  No Repudio
                </span>
                <p className="text-2xl font-black text-purple-800 mt-1 font-mono">
                  Sellado
                </p>
                <span className="text-[10px] text-purple-600 font-bold mt-0.5 block">Hash por login/logout</span>
              </div>
              <div className="p-3.5 bg-purple-500/10 text-purple-600 rounded-2xl">
                <span className="material-symbols-outlined text-3xl">lock_clock</span>
              </div>
            </div>

          </div>

          {/* FILTROS Y BÚSQUEDA */}
          <div className="bg-surface-container-lowest p-4 rounded-3xl border border-outline-variant shadow-sm flex flex-col md:flex-row gap-3 items-center">
            <div className="relative flex-1 w-full">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg">search</span>
              <input
                type="text"
                placeholder="Buscar por usuario, correo, IP o ID de sesión..."
                value={busquedaSesion}
                onChange={(e) => setBusquedaSesion(e.target.value)}
                className="w-full bg-surface-container-low pl-10 pr-4 py-2.5 rounded-2xl text-xs text-on-surface border border-outline-variant/60 outline-none focus:border-primary transition-all"
              />
            </div>

            <div className="flex gap-2 w-full md:w-auto">
              <select
                value={filtroRolSesion}
                onChange={(e) => setFiltroRolSesion(e.target.value)}
                className="bg-surface-container-low px-3 py-2.5 rounded-2xl text-xs font-bold text-on-surface border border-outline-variant/60 outline-none cursor-pointer"
              >
                <option value="TODOS">Rol: Todos</option>
                <option value="director">Director</option>
                <option value="analista">Analista</option>
                <option value="coordinador">Coordinador</option>
                <option value="operador">Operador</option>
                <option value="admin">Administrador</option>
              </select>

              <select
                value={filtroEstadoSesion}
                onChange={(e) => setFiltroEstadoSesion(e.target.value)}
                className="bg-surface-container-low px-3 py-2.5 rounded-2xl text-xs font-bold text-on-surface border border-outline-variant/60 outline-none cursor-pointer"
              >
                <option value="TODOS">Estado: Todos</option>
                <option value="activa">Solo Activas (En Línea)</option>
                <option value="finalizada">Finalizadas</option>
              </select>
            </div>
          </div>

          {/* TABLA DE SESIONES E INGRESOS/SALIDAS */}
          <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden">
            <div className="p-5 border-b border-outline-variant flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-on-surface">Historial Cronológico de Ingresos y Salidas</h3>
                <p className="text-xs text-on-surface-variant">Fechas, horas exactas y cómputo de tiempo utilizado en el sistema</p>
              </div>
              <span className="text-xs font-bold text-on-surface-variant">
                Mostrando {sesionesFiltradas.length} de {data?.sesionesAcceso?.length || 0}
              </span>
            </div>

            {sesionesFiltradas.length === 0 ? (
              <div className="p-12 text-center text-on-surface-variant flex flex-col items-center gap-3">
                <span className="material-symbols-outlined text-4xl text-outline-variant">manage_history</span>
                <p className="text-sm font-medium">No se encontraron registros de sesión para este filtro.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-container-low/70 border-b border-outline-variant text-[11px] font-bold text-on-surface-variant uppercase">
                    <tr>
                      <th className="py-3 px-4">Usuario / Correo</th>
                      <th className="py-3 px-4">Rol</th>
                      <th className="py-3 px-4">Inicio de Sesión (Ingreso)</th>
                      <th className="py-3 px-4">Cierre de Sesión (Salida)</th>
                      <th className="py-3 px-4 text-center">Tiempo Utilizado</th>
                      <th className="py-3 px-4">Terminal / IP</th>
                      <th className="py-3 px-4 text-center">Estado</th>
                      <th className="py-3 px-4 text-right">Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/30">
                    {sesionesFiltradas.map((s: any) => {
                      const fechaIngresoFormat = new Date(s.fecha_ingreso).toLocaleString('es-CO', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit'
                      })
                      const fechaSalidaFormat = s.fecha_salida ? new Date(s.fecha_salida).toLocaleString('es-CO', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit'
                      }) : '—'

                      const esActiva = s.estado === 'activa'

                      return (
                        <tr key={s.id} className="hover:bg-surface-container-low/40 transition-colors">
                          <td className="py-3 px-4">
                            <span className="font-bold text-on-surface block text-xs">{s.usuario_nombre}</span>
                            <span className="text-[10px] text-on-surface-variant font-mono">{s.email || '—'}</span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                              s.usuario_rol === 'director' ? 'bg-amber-100 text-amber-800' :
                              s.usuario_rol === 'admin' ? 'bg-purple-100 text-purple-800' :
                              'bg-slate-100 text-slate-800'
                            }`}>
                              {s.usuario_rol}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-on-surface whitespace-nowrap">
                            {fechaIngresoFormat}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-on-surface-variant whitespace-nowrap">
                            {fechaSalidaFormat}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <span className={`inline-flex px-2.5 py-1 rounded-xl text-xs font-mono font-bold ${
                              esActiva 
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' 
                                : 'bg-surface-container text-on-surface'
                            }`}>
                              {s.duracion_texto}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[11px] text-on-surface-variant whitespace-nowrap">
                            <span className="block font-mono text-[10px]">{s.ip_address}</span>
                            <span className="text-[10px] truncate max-w-[140px] block" title={s.dispositivo}>
                              {s.dispositivo}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                              esActiva
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${esActiva ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
                              {esActiva ? 'En Línea' : 'Finalizada'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {esAdmin ? (
                              esActiva ? (
                                <button
                                  onClick={() => handleCerrarSesionAdmin(s.sesion_id)}
                                  disabled={submitting}
                                  className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-bold transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                                  title="Cerrar sesión como Administrador"
                                >
                                  Cerrar Sesión
                                </button>
                              ) : (
                                <span className="text-[10px] text-on-surface-variant font-mono">Cerrada</span>
                              )
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400" title="Registro inmutable para todos los roles">
                                <span className="material-symbols-outlined text-[13px]">lock</span>
                                Inmutable
                              </span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE JUSTIFICACIÓN TÉCNICA OBLIGATORIA PARA RECHAZOS (ISO 17025) */}
      {/* ========================================================================= */}
      {rechazoModalOpen && rechazoTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-outline-variant space-y-4">
            <div className="flex items-center gap-3 text-amber-600">
              <span className="material-symbols-outlined text-3xl">warning</span>
              <div>
                <h3 className="font-bold text-base text-slate-900">Justificación Técnica de Rechazo</h3>
                <p className="text-xs text-slate-500">Requisito obligatorio de no conformidad ISO/IEC 17025</p>
              </div>
            </div>

            <p className="text-xs text-slate-600">
              Está a punto de rechazar o devolver el elemento <strong className="font-mono text-slate-900">{rechazoTarget.codigo}</strong>. Por favor describa las causales técnicas o no conformidades encontradas:
            </p>

            <textarea
              rows={4}
              value={motivoRechazo}
              onChange={(e) => setMotivoRechazo(e.target.value)}
              placeholder="Ej: Resultados fuera del límite de control; blanco de reactivo contaminado; o insumo no cumple con la pureza requerida..."
              className="w-full p-3.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs text-slate-800 outline-none focus:border-amber-500 focus:bg-white transition-all resize-none"
            />

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setRechazoModalOpen(false)}
                disabled={submitting}
                className="px-4 py-2 text-slate-600 text-xs font-bold hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmarRechazo}
                disabled={submitting || motivoRechazo.trim().length < 5}
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-all shadow-md active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Firmando y Registrando...' : 'Confirmar Rechazo y Firmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE INFORME MEMBRETADO IMPRIMIBLE PARA LA DIRECCIÓN */}
      {/* ========================================================================= */}
      <InformeDirectorModal
        isOpen={informeModalOpen}
        onClose={() => setInformeModalOpen(false)}
        decisiones={decisionesFiltradas}
        periodoNombre={nombrePeriodoTexto}
        directorNombre={data?.currentUser?.nombre}
        sesiones={data?.sesionesAcceso || []}
      />

      {/* ========================================================================= */}
      {/* MODAL DE EXPEDIENTE / DETALLE FORENSE */}
      {/* ========================================================================= */}
      <DetalleAuditoriaModal
        isOpen={detalleModalOpen}
        onClose={() => setDetalleModalOpen(false)}
        item={selectedDetalle}
        tipo={tipoDetalle}
      />

    </div>
  )
}
