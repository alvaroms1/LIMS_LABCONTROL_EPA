'use client'

import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { useRoleContext } from '@/contexts/UserRoleContext'
import { 
  getEstacionesConMuestras, 
  guardarAsignacionEnsayos, 
  guardarResultadosEnsayos,
  aprobarMuestra,
  aprobarMonitoreoCompleto
} from './actions'
import LimsCrudModule from '@/components/LimsCrudModule'

interface ElementoQuimico {
  z: number
  simbolo: string
  nombre: string
  masa: number
  valencias: string
  categoria: 'Metal Pesado' | 'Alcalino / Alcalinotérreo' | 'No Metal / Nutriente' | 'Halógeno' | 'Metaloide / Otro'
  cas: string
  metodoAgua: string
  limiteRef: string
}

const ELEMENTOS_LABORATORIO: ElementoQuimico[] = [
  { z: 1, simbolo: 'H', nombre: 'Hidrógeno', masa: 1.008, valencias: '+1, -1', categoria: 'No Metal / Nutriente', cas: '1333-74-0', metodoAgua: 'SM 4500-H+ B (Potenciometría pH)', limiteRef: 'pH 6.0 - 9.0 (Res. 0631)' },
  { z: 6, simbolo: 'C', nombre: 'Carbono', masa: 12.011, valencias: '+2, +4, -4', categoria: 'No Metal / Nutriente', cas: '7440-44-0', metodoAgua: 'SM 5310 B (COT Combustión IR)', limiteRef: 'Seg. COT / Alcalinidad' },
  { z: 7, simbolo: 'N', nombre: 'Nitrógeno', masa: 14.007, valencias: '-3, +3, +5', categoria: 'No Metal / Nutriente', cas: '7727-37-9', metodoAgua: 'SM 4500-N / Kjeldahl / Fotometría', limiteRef: 'N-Total <= 10-50 mg/L' },
  { z: 8, simbolo: 'O', nombre: 'Oxígeno', masa: 15.999, valencias: '-2', categoria: 'No Metal / Nutriente', cas: '7782-44-7', metodoAgua: 'SM 4500-O G (Luminiscencia / Winkler)', limiteRef: 'OD >= 4.0 mg/L' },
  { z: 9, simbolo: 'F', nombre: 'Flúor', masa: 18.998, valencias: '-1', categoria: 'Halógeno', cas: '7782-41-4', metodoAgua: 'SM 4500-F- C (Electrodo Selectivo / SPADNS)', limiteRef: '<= 1.0 mg/L (Res. 2115)' },
  { z: 11, simbolo: 'Na', nombre: 'Sodio', masa: 22.990, valencias: '+1', categoria: 'Alcalino / Alcalinotérreo', cas: '7440-23-5', metodoAgua: 'SM 3111 B (Absorción Atómica Llama)', limiteRef: '<= 200 mg/L (Agua Potable)' },
  { z: 12, simbolo: 'Mg', nombre: 'Magnesio', masa: 24.305, valencias: '+2', categoria: 'Alcalino / Alcalinotérreo', cas: '7439-95-4', metodoAgua: 'SM 3500-Mg B / SM 2340 C (Dureza EDTA)', limiteRef: '<= 36 mg/L (Res. 2115)' },
  { z: 13, simbolo: 'Al', nombre: 'Aluminio', masa: 26.982, valencias: '+3', categoria: 'Metaloide / Otro', cas: '7429-90-5', metodoAgua: 'SM 3500-Al B (Eriocromo Cianina R / AA)', limiteRef: '<= 0.2 mg/L (Res. 2115)' },
  { z: 14, simbolo: 'Si', nombre: 'Silicio', masa: 28.085, valencias: '+4', categoria: 'Metaloide / Otro', cas: '7440-21-3', metodoAgua: 'SM 4500-SiO2 C (Molibdosilicato)', limiteRef: 'Monitoreo Calderas / Aguas' },
  { z: 15, simbolo: 'P', nombre: 'Fósforo', masa: 30.974, valencias: '-3, +3, +5', categoria: 'No Metal / Nutriente', cas: '7723-14-0', metodoAgua: 'SM 4500-P E (Ácido Ascórbico 880 nm)', limiteRef: 'P-Total <= 5.0 mg/L' },
  { z: 16, simbolo: 'S', nombre: 'Azufre', masa: 32.06, valencias: '-2, +4, +6', categoria: 'No Metal / Nutriente', cas: '7704-34-9', metodoAgua: 'SM 4500-SO42- E (Turbidimetría) / SM 4500-S2-', limiteRef: 'SO4 <= 250 mg/L / S2- <= 1.0 mg/L' },
  { z: 17, simbolo: 'Cl', nombre: 'Cloro', masa: 35.45, valencias: '-1, +1, +3, +5, +7', categoria: 'Halógeno', cas: '7782-50-5', metodoAgua: 'SM 4500-Cl G (DPD) / SM 4500-Cl- B (Argentometría)', limiteRef: 'Cl Libre 0.3-2.0 mg/L / Cl- <= 250 mg/L' },
  { z: 19, simbolo: 'K', nombre: 'Potasio', masa: 39.098, valencias: '+1', categoria: 'Alcalino / Alcalinotérreo', cas: '7440-09-7', metodoAgua: 'SM 3111 B (Absorción Atómica Llama)', limiteRef: 'Balance Iónico Agua' },
  { z: 20, simbolo: 'Ca', nombre: 'Calcio', masa: 40.078, valencias: '+2', categoria: 'Alcalino / Alcalinotérreo', cas: '7440-70-2', metodoAgua: 'SM 3500-Ca B (Titulación EDTA)', limiteRef: '<= 60 mg/L (Res. 2115)' },
  { z: 24, simbolo: 'Cr', nombre: 'Cromo', masa: 51.996, valencias: '+2, +3, +6', categoria: 'Metal Pesado', cas: '7440-47-3', metodoAgua: 'SM 3111 B (AA) / SM 3500-Cr B (Difenilcarbazida)', limiteRef: 'Cr <= 0.5 mg/L (Res. 0631) / 0.05 mg/L (Potable)' },
  { z: 25, simbolo: 'Mn', nombre: 'Manganeso', masa: 54.938, valencias: '+2, +4, +7', categoria: 'Metal Pesado', cas: '7439-96-5', metodoAgua: 'SM 3111 B (Absorción Atómica / Persulfato)', limiteRef: '<= 0.1 mg/L (Res. 2115)' },
  { z: 26, simbolo: 'Fe', nombre: 'Hierro', masa: 55.845, valencias: '+2, +3', categoria: 'Metal Pesado', cas: '7439-89-6', metodoAgua: 'SM 3500-Fe B (Fenantrolina 510 nm) / AA', limiteRef: '<= 0.3 mg/L (Res. 2115) / <= 2.0 mg/L (Vert.)' },
  { z: 27, simbolo: 'Co', nombre: 'Cobalto', masa: 58.933, valencias: '+2, +3', categoria: 'Metal Pesado', cas: '7440-48-4', metodoAgua: 'SM 3111 B / EPA 200.7 (ICP-OES)', limiteRef: '<= 0.5 mg/L (Res. 0631)' },
  { z: 28, simbolo: 'Ni', nombre: 'Níquel', masa: 58.693, valencias: '+2, +3', categoria: 'Metal Pesado', cas: '7440-02-0', metodoAgua: 'SM 3111 B / EPA 200.8 (ICP-MS)', limiteRef: '<= 0.5 mg/L (Res. 0631) / 0.02 mg/L (Potable)' },
  { z: 29, simbolo: 'Cu', nombre: 'Cobre', masa: 63.546, valencias: '+1, +2', categoria: 'Metal Pesado', cas: '7440-50-8', metodoAgua: 'SM 3111 B (AA Llama)', limiteRef: '<= 1.0 mg/L (Res. 0631 y Res. 2115)' },
  { z: 30, simbolo: 'Zn', nombre: 'Zinc', masa: 65.38, valencias: '+2', categoria: 'Metal Pesado', cas: '7440-66-6', metodoAgua: 'SM 3111 B (AA Llama)', limiteRef: '<= 3.0 mg/L (Res. 0631 y Res. 2115)' },
  { z: 33, simbolo: 'As', nombre: 'Arsénico', masa: 74.922, valencias: '-3, +3, +5', categoria: 'Metaloide / Otro', cas: '7440-38-2', metodoAgua: 'SM 3114 B (Generación de Hidruros AA)', limiteRef: '<= 0.1 mg/L (Vert.) / 0.01 mg/L (Potable)' },
  { z: 34, simbolo: 'Se', nombre: 'Selenio', masa: 78.971, valencias: '-2, +4, +6', categoria: 'Metaloide / Otro', cas: '7782-49-2', metodoAgua: 'SM 3114 B (Generación de Hidruros AA)', limiteRef: '<= 0.2 mg/L (Vert.) / 0.01 mg/L (Potable)' },
  { z: 47, simbolo: 'Ag', nombre: 'Plata', masa: 107.868, valencias: '+1', categoria: 'Metal Pesado', cas: '7440-22-4', metodoAgua: 'SM 3111 B / Reactivo Argentométrico Cl-', limiteRef: '<= 0.2 mg/L (Res. 0631)' },
  { z: 48, simbolo: 'Cd', nombre: 'Cadmio', masa: 112.414, valencias: '+2', categoria: 'Metal Pesado', cas: '7440-43-9', metodoAgua: 'SM 3113 B (Horno de Grafito AA)', limiteRef: '<= 0.05 mg/L (Vert.) / 0.003 mg/L (Potable)' },
  { z: 56, simbolo: 'Ba', nombre: 'Bario', masa: 137.327, valencias: '+2', categoria: 'Alcalino / Alcalinotérreo', cas: '7440-39-3', metodoAgua: 'SM 3111 D (Llama Óxido Nitroso / BaCl2)', limiteRef: '<= 1.0 mg/L (Res. 0631) / 0.7 mg/L (Potable)' },
  { z: 80, simbolo: 'Hg', nombre: 'Mercurio', masa: 200.592, valencias: '+1, +2', categoria: 'Metal Pesado', cas: '7439-97-6', metodoAgua: 'SM 3112 B (Vapor Frío Absorción Atómica)', limiteRef: '<= 0.01 mg/L (Vert.) / 0.001 mg/L (Potable)' },
  { z: 82, simbolo: 'Pb', nombre: 'Plomo', masa: 207.2, valencias: '+2, +4', categoria: 'Metal Pesado', cas: '7439-92-1', metodoAgua: 'SM 3113 B (Horno de Grafito AA)', limiteRef: '<= 0.2 mg/L (Vert.) / 0.01 mg/L (Potable)' },
]

interface Estacion {
  id: string
  nombre: string
  latitud: number | null
  longitud: number | null
  tipo_matriz: string
}

interface EnsayoCatalogo {
  id: string
  nombre: string
  unidad: string
  limite_min: number | null
  limite_max: number | null
  metodo?: string | null
}

interface Muestra {
  id: string
  codigo_interno: string
  nombre_muestra?: string | null
  estacion_id: string
  analista_id: string
  fecha_recoleccion: string
  hora_monitoreo?: string | null
  tipo_envase: string
  estado: 'ingresada' | 'registrada' | 'en_analisis' | 'completada' | 'rechazada'
  metricas: Record<string, any>
  id_monitoreo: string | null
  aprobada: boolean
  fecha_aprobacion?: string | null
  created_at: string
  estaciones_monitoreo?: {
    id: string
    nombre: string
    tipo_matriz: string
    codigo_estacion?: string | null
  }
}

interface MonitoreoAgrupado {
  id_monitoreo: string
  estacionNombre: string
  tipoMatriz: string
  fechaRecoleccion: string
  cantidadMuestras: number
}

function EnsayosContent() {
  const [activeTab, setActiveTab] = useState<'asignacion' | 'resultados' | 'informes_tecnicos' | 'desecho' | 'tabla_periodica'>('asignacion')
  const [selectedElemento, setSelectedElemento] = useState<ElementoQuimico>(ELEMENTOS_LABORATORIO[14])
  const [filtroCatElemento, setFiltroCatElemento] = useState<string>('TODAS')
  const [busquedaElemento, setBusquedaElemento] = useState<string>('')
  const [calcPm, setCalcPm] = useState<string>('294.18')
  const [calcMolaridad, setCalcMolaridad] = useState<string>('0.0416')
  const [calcVolumenMl, setCalcVolumenMl] = useState<string>('1000')
  
  // Datos principales
  const [estaciones, setEstaciones] = useState<Estacion[]>([])
  const [catalogoEnsayos, setCatalogoEnsayos] = useState<EnsayoCatalogo[]>([])
  const [muestras, setMuestras] = useState<Muestra[]>([])
  
  const [loading, setLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Selección de Monitoreo (ID de Monitoreo)
  const [selectedMonitoreoId, setSelectedMonitoreoId] = useState<string>('')
  const [searchMonitoreo, setSearchMonitoreo] = useState('')
  const [dropdownMonitoreoOpen, setDropdownMonitoreoOpen] = useState(false)
  const dropdownWrapperRef = useRef<HTMLDivElement>(null)

  // Modal / Panel de Asignación
  const [asignarModalOpen, setAsignarModalOpen] = useState(false)
  const [targetMuestra, setTargetMuestra] = useState<Muestra | null>(null)
  const [tempAsignados, setTempAsignados] = useState<Record<string, boolean>>({})
  const [tempEstadoMuestra, setTempEstadoMuestra] = useState<'ingresada' | 'registrada' | 'en_analisis' | 'completada' | 'rechazada'>('ingresada')

  // Estado del formulario de Resultados
  const [resultadosForm, setResultadosForm] = useState<Record<string, Record<string, string>>>({})
  const [completarMuestraToggle, setCompletarMuestraToggle] = useState<Record<string, boolean>>({})
  // Rastreo de cambios por muestra: true = hay al menos un valor modificado respecto a lo guardado
  const [hasChanges, setHasChanges] = useState<Record<string, boolean>>({})

  // Rol del usuario logueado
  const { effectiveRole: userRole } = useRoleContext()
  const [userLoading, setUserLoading] = useState(false)

  // Modal de doble confirmación
  const [confirmCompletarOpen, setConfirmCompletarOpen] = useState(false)
  const [completarMuestraTargetId, setCompletarMuestraTargetId] = useState<string | null>(null)

  // Modal de doble confirmación para aprobación de lote
  const [confirmAprobarLoteOpen, setConfirmAprobarLoteOpen] = useState(false)

  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const initialMonitoreo = searchParams.get('monitoreo')
    if (initialMonitoreo) {
      setSelectedMonitoreoId(initialMonitoreo)
      setSearchMonitoreo(initialMonitoreo)
      setActiveTab('resultados')
    }
  }, [searchParams])

  // Cargar Rol del usuario (Ahora gestionado por UserRoleContext)

  // Validación de acceso a Reporte de Resultados
  useEffect(() => {
    if (activeTab === 'resultados' && selectedMonitoreoId && userRole && muestras.length > 0) {
      const esAdmin = userRole === 'admin'
      if (!esAdmin) {
        const muestrasDelMonitoreo = muestras.filter(m => m.id_monitoreo === selectedMonitoreoId)
        if (muestrasDelMonitoreo.length > 0) {
          const hayMuestrasSinAsignar = muestrasDelMonitoreo.some(m => m.estado === 'ingresada' || m.estado === 'registrada')
          
          if (hayMuestrasSinAsignar) {
            alert(`Acceso Denegado:\n\nEl monitoreo ${selectedMonitoreoId} contiene muestras sin ensayos asignados.\nDebe asignar ensayos a TODAS las muestras de este monitoreo antes de poder iniciar el reporte de resultados.`)
            setSelectedMonitoreoId('')
            setSearchMonitoreo('')
            setActiveTab('asignacion')
          }
        }
      }
    }
  }, [selectedMonitoreoId, activeTab, userRole, muestras])


  // Cargar datos
  async function cargarDatos() {
    try {
      setLoading(true)
      const res = await getEstacionesConMuestras()
      setEstaciones(res.estaciones)
      setCatalogoEnsayos(res.catalogoEnsayos)
      setMuestras(res.muestras)

      // Calcular monitoreos reactivamente
      const map: Record<string, MonitoreoAgrupado> = {}
      res.muestras.forEach(m => {
        const idMon = m.id_monitoreo
        if (!idMon) return
        if (!map[idMon]) {
          map[idMon] = {
            id_monitoreo: idMon,
            estacionNombre: m.estaciones_monitoreo?.nombre || 'Estación Desconocida',
            tipoMatriz: m.estaciones_monitoreo?.tipo_matriz || 'Matriz Desconocida',
            fechaRecoleccion: m.fecha_recoleccion,
            cantidadMuestras: 0
          }
        }
        map[idMon].cantidadMuestras++
      })

      const listMonitoreos = Object.values(map).sort((a, b) => b.id_monitoreo.localeCompare(a.id_monitoreo))

      // No auto-seleccionar para dejar el input en blanco, listo para buscar o seleccionar

      // Inicializar formularios de resultados
      const formInit: Record<string, Record<string, string>> = {}
      const toggleInit: Record<string, boolean> = {}

      res.muestras.forEach(m => {
        formInit[m.id] = {}
        res.catalogoEnsayos.forEach(ensayo => {
          const metrica = m.metricas?.[ensayo.nombre]
          formInit[m.id][ensayo.nombre] = metrica?.resultado !== undefined && metrica?.resultado !== null
            ? metrica.resultado.toString()
            : ''
        })
        toggleInit[m.id] = m.estado === 'completada'
      })

      setResultadosForm(formInit)
      setCompletarMuestraToggle(toggleInit)
    } catch (err: any) {
      console.error('Error al cargar datos en ensayos:', err)
      setErrorMsg('Error al conectar con la base de datos de Supabase.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargarDatos()
  }, [])

  // Limpiar/restaurar formulario de resultados al cambiar pestaña o monitoreo
  useEffect(() => {
    if (muestras.length > 0 && catalogoEnsayos.length > 0) {
      const formInit: Record<string, Record<string, string>> = {}
      muestras.forEach(m => {
        formInit[m.id] = {}
        catalogoEnsayos.forEach(ensayo => {
          const metrica = m.metricas?.[ensayo.nombre]
          formInit[m.id][ensayo.nombre] = metrica?.resultado !== undefined && metrica?.resultado !== null
            ? metrica.resultado.toString()
            : ''
        })
      })
      setResultadosForm(formInit)
      // Inicializar hasChanges en false para todas las muestras
      const changesInit: Record<string, boolean> = {}
      muestras.forEach(m => { changesInit[m.id] = false })
      setHasChanges(changesInit)
    }
  }, [activeTab, selectedMonitoreoId, muestras, catalogoEnsayos])

  // Listener para cerrar dropdown al hacer clic fuera
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownWrapperRef.current && !dropdownWrapperRef.current.contains(event.target as Node)) {
        setDropdownMonitoreoOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Agrupar monitoreos únicos basados en las muestras cargadas
  const monitoreos = useMemo(() => {
    const map: Record<string, MonitoreoAgrupado> = {}
    muestras.forEach(m => {
      const idMon = m.id_monitoreo
      if (!idMon) return
      if (!map[idMon]) {
        map[idMon] = {
          id_monitoreo: idMon,
          estacionNombre: m.estaciones_monitoreo?.nombre || 'Estación Desconocida',
          tipoMatriz: m.estaciones_monitoreo?.tipo_matriz || 'Matriz Desconocida',
          fechaRecoleccion: m.fecha_recoleccion,
          cantidadMuestras: 0
        }
      }
      map[idMon].cantidadMuestras++
    })
    return Object.values(map).sort((a, b) => b.id_monitoreo.localeCompare(a.id_monitoreo))
  }, [muestras])

  // Buscar monitoreo seleccionado
  const selectedMonitoreo = monitoreos.find(m => m.id_monitoreo === selectedMonitoreoId)

  // Filtrar lista desplegable de monitoreos
  const monitoreosFiltrados = monitoreos.filter(m =>
    m.id_monitoreo.toLowerCase().includes(searchMonitoreo.toLowerCase()) ||
    m.estacionNombre.toLowerCase().includes(searchMonitoreo.toLowerCase())
  )

  // Muestras asociadas al monitoreo seleccionado
  const muestrasFiltradas = muestras.filter(m => m.id_monitoreo === selectedMonitoreoId)

  // Muestras que tienen al menos un ensayo asignado (para reporte de resultados)
  const muestrasConEnsayosAsignados = muestrasFiltradas.filter(m => {
    return Object.values(m.metricas || {}).some((metrica: any) => metrica.asignado)
  })

  // Verificar si hay muestras del monitoreo actual completadas pero aún no aprobadas
  const tieneMuestrasPorAprobar = muestrasConEnsayosAsignados.some(
    m => m.estado === 'completada' && !m.aprobada
  )

  // Abrir Modal de Asignación
  function handleAbrirAsignacion(muestra: Muestra) {
    if (muestra.estado === 'rechazada') {
      alert('Esta muestra fue RECHAZADA en la recepción (No Apta para Ensayo). No es posible asignarle análisis físico-químicos.')
      return
    }
    setTargetMuestra(muestra)
    setTempEstadoMuestra(muestra.estado)
    setErrorMsg(null)
    
    // Crear un mapa temporal de asignación
    const asignadosInit: Record<string, boolean> = {}
    catalogoEnsayos.forEach(ensayo => {
      const metrica = muestra.metricas?.[ensayo.nombre]
      asignadosInit[ensayo.nombre] = metrica?.asignado || false
    })
    setTempAsignados(asignadosInit)
    setAsignarModalOpen(true)
  }

  // Guardar Asignación de Ensayos
  async function handleGuardarAsignacion() {
    if (!targetMuestra) return
    if (!window.confirm('¿Desea confirmar la asignación de estos ensayos/parámetros a la muestra?')) return
    setIsSubmitting(true)
    setErrorMsg(null)
    setSuccessMsg(null)

    // Validar: debe haber al menos un ensayo seleccionado
    const algunEnsayoSeleccionado = Object.values(tempAsignados).some(v => v === true)
    if (!algunEnsayoSeleccionado) {
      setErrorMsg('Debe seleccionar y asignar por lo menos un análisis o parámetro a la muestra para poder guardar.')
      setIsSubmitting(false)
      return
    }

    try {
      // Reconstruir objeto metricas
      const nuevasMetricas: Record<string, any> = { ...targetMuestra.metricas }

      catalogoEnsayos.forEach(ensayo => {
        const estaAsignado = tempAsignados[ensayo.nombre] || false
        
        // Conservar métricas existentes si se reasignan, o inicializarlas
        const metricaExistente = targetMuestra.metricas?.[ensayo.nombre]
        
        nuevasMetricas[ensayo.nombre] = {
          asignado: estaAsignado,
          resultado: estaAsignado ? (metricaExistente?.resultado ?? null) : null,
          unidad: ensayo.unidad,
          limite_min: ensayo.limite_min,
          limite_max: ensayo.limite_max,
          metodo: ensayo.metodo,
          fecha_analisis: estaAsignado ? (metricaExistente?.fecha_analisis ?? null) : null
        }
      })

      const res = await guardarAsignacionEnsayos(targetMuestra.id, nuevasMetricas, 'en_analisis')
      if (res.success) {
        const fisSuffix = (res as any).codigoAnalisisFis ? ` (${(res as any).codigoAnalisisFis})` : ''
        setSuccessMsg(`Ensayos asignados correctamente para ${targetMuestra.codigo_interno}${fisSuffix}.`)
        setAsignarModalOpen(false)
        setTargetMuestra(null)
        await cargarDatos()
      } else {
        setErrorMsg('Error al guardar asignación: ' + res.error)
      }
    } catch (err: any) {
      setErrorMsg('Error inesperado: ' + err.message)
    } finally {
      setIsSubmitting(false)
      setTimeout(() => setSuccessMsg(null), 4000)
    }
  }

  // Guardar Resultados Real (Ejecución tras validaciones y doble confirmación)
  async function ejecutarGuardarResultados(muestraId: string) {
    const muestra = muestras.find(m => m.id === muestraId)
    if (!muestra) return
    setIsSubmitting(true)
    setErrorMsg(null)
    setSuccessMsg(null)

    try {
      const nuevasMetricas: Record<string, any> = { ...muestra.metricas }
      const valoresMuestra = resultadosForm[muestraId] || {}

      catalogoEnsayos.forEach(ensayo => {
        const metrica = muestra.metricas?.[ensayo.nombre]
        if (metrica?.asignado) {
          let valorIngresado = valoresMuestra[ensayo.nombre]?.trim()
          
          if (valorIngresado?.endsWith('.')) {
            valorIngresado = valorIngresado.slice(0, -1)
          }

          const resultadoNuevo = valorIngresado !== '' ? parseFloat(valorIngresado) || valorIngresado : null
          const resultadoAnterior = metrica?.resultado

          // Solo actualizar fecha_analisis si el valor CAMBIÓ respecto al guardado anteriormente
          let nuevaFechaAnalisis = metrica?.fecha_analisis ?? null
          if (valorIngresado === '' || valorIngresado === undefined) {
            // Si borran el valor, limpiar también la fecha
            nuevaFechaAnalisis = null
          } else if (String(resultadoNuevo) !== String(resultadoAnterior)) {
            // Solo actualizar la fecha si el valor es diferente al que ya estaba guardado
            nuevaFechaAnalisis = new Date().toISOString()
          }
          // Si el valor es igual al anterior, nuevaFechaAnalisis conserva la fecha original

          let nuevoAprobado = metrica?.aprobado
          let nuevasObservaciones = metrica?.observaciones

          // Si el parámetro estaba rechazado y el analista lo guarda, limpiamos el estado de rechazo
          // para que vuelva a estar pendiente de revisión (color normal).
          if (nuevoAprobado === false) {
            nuevoAprobado = null
            nuevasObservaciones = null
          }

          nuevasMetricas[ensayo.nombre] = {
            ...metrica,
            resultado: resultadoNuevo,
            fecha_analisis: nuevaFechaAnalisis,
            metodo: ensayo.metodo,
            aprobado: nuevoAprobado,
            observaciones: nuevasObservaciones
          }
        }
      })

      // Determinar estado final
      let estadoFinal: 'ingresada' | 'registrada' | 'en_analisis' | 'completada' | 'rechazada' = muestra.estado
      if (completarMuestraToggle[muestraId]) {
        estadoFinal = 'completada'
      } else if ((muestra.estado === 'registrada' || muestra.estado === 'ingresada') && Object.keys(valoresMuestra).some(k => valoresMuestra[k] !== '')) {
        estadoFinal = 'en_analisis'
      }

      const res = await guardarResultadosEnsayos(muestraId, nuevasMetricas, estadoFinal, {
        codigo_muestra: muestra.codigo_interno,
        id_estacion: muestra.estacion_id || null,
        id_monitoreo: muestra.id_monitoreo || null
      })
      if (res.success) {
        const fisSuffix = (res as any).codigoAnalisisFis ? ` (${(res as any).codigoAnalisisFis})` : ''
        setSuccessMsg(`Resultados guardados y actualizados para ${muestra.codigo_interno}${fisSuffix}.`)
        await cargarDatos()
      } else {
        setErrorMsg('Error al guardar resultados: ' + res.error)
      }
    } catch (err: any) {
      setErrorMsg('Error inesperado: ' + err.message)
    } finally {
      setIsSubmitting(false)
      setTimeout(() => setSuccessMsg(null), 4000)
    }
  }

  // Guardar Resultados de una Muestra (Validador e Interceptor)
  async function handleGuardarResultados(muestraId: string) {
    const muestra = muestras.find(m => m.id === muestraId)
    if (!muestra) return

    setErrorMsg(null)
    setSuccessMsg(null)

    if (muestra.aprobada) {
      setErrorMsg('Esta muestra ya está aprobada y sus resultados están bloqueados.')
      return
    }

    const valoresMuestra = resultadosForm[muestraId] || {}
    const ensayosAsignados = catalogoEnsayos.filter(ensayo => muestra.metricas?.[ensayo.nombre]?.asignado)

    // 1. Validar que se haya ingresado al menos un valor en los parámetros asignados
    const tieneAlMenosUnValor = ensayosAsignados.some(e => {
      const v = valoresMuestra[e.nombre]?.trim()
      return v !== undefined && v !== ''
    })

    if (!tieneAlMenosUnValor) {
      setErrorMsg(`Debe ingresar al menos un valor de resultado para guardar resultados en la muestra ${muestra.codigo_interno}.`)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    // 2. Validar que todos los campos asignados tengan un valor numérico válido si se marca como Completada
    const esCompletada = completarMuestraToggle[muestraId] || false
    if (esCompletada) {
      const todosTienenValorNumerico = ensayosAsignados.every(e => {
        const v = valoresMuestra[e.nombre]?.trim()
        if (v === undefined || v === '') return false
        // Validar que sea un número flotante válido
        const num = Number(v)
        return !isNaN(num)
      })

      if (!todosTienenValorNumerico) {
        setErrorMsg(`No se puede completar la muestra ${muestra.codigo_interno} porque algunos parámetros asignados no tienen un valor numérico válido. Todos los análisis asignados deben tener valores numéricos válidos para poder cerrar la muestra.`)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }

      // Si pasa validaciones de completado, activar modal de doble verificación
      setCompletarMuestraTargetId(muestraId)
      setConfirmCompletarOpen(true)
    } else {
      // Si no es completada, guardar resultados directamente con confirmación simple
      if (!window.confirm('¿Desea confirmar el guardado parcial de los resultados ingresados?')) return
      await ejecutarGuardarResultados(muestraId)
    }
  }

  // Aprobación de Muestra Individual (Admin/Director)
  async function handleAprobarMuestra(muestraId: string) {
    setIsSubmitting(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const res = await aprobarMuestra(muestraId)
      if (res.success) {
        setSuccessMsg('Resultados de la muestra autorizados y aprobados correctamente.')
        await cargarDatos()
      } else {
        setErrorMsg('Error al aprobar muestra: ' + res.error)
      }
    } catch (err: any) {
      setErrorMsg('Error inesperado: ' + err.message)
    } finally {
      setIsSubmitting(false)
      setTimeout(() => setSuccessMsg(null), 4000)
    }
  }

  // Ejecución real de aprobación de monitoreo completo
  async function ejecutarAprobarMonitoreoCompleto() {
    if (!selectedMonitoreoId) return
    setIsSubmitting(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const res = await aprobarMonitoreoCompleto(selectedMonitoreoId)
      if (res.success) {
        setSuccessMsg(`Se han aprobado todas las muestras completadas del monitoreo ${selectedMonitoreoId}.`)
        await cargarDatos()
      } else {
        setErrorMsg('Error al aprobar lote: ' + res.error)
      }
    } catch (err: any) {
      setErrorMsg('Error inesperado: ' + err.message)
    } finally {
      setIsSubmitting(false)
      setTimeout(() => setSuccessMsg(null), 4000)
    }
  }

  // Aprobación de Monitoreo Completo (Abre el modal de confirmación)
  function handleAprobarMonitoreoCompleto() {
    if (!selectedMonitoreoId) return
    setConfirmAprobarLoteOpen(true)
  }

  // Contadores rápidos analíticos
  const totalAsignados = muestras.reduce((acc, m) => {
    return acc + Object.values(m.metricas || {}).filter((metrica: any) => metrica.asignado).length
  }, 0)

  const totalPendientesReporte = muestras.reduce((acc, m) => {
    if (m.estado === 'completada') return acc
    return acc + Object.values(m.metricas || {}).filter((metrica: any) => {
      if (!metrica.asignado) return false
      const res = metrica.resultado
      return res === null || res === undefined || (typeof res === 'string' && res.trim() === '')
    }).length
  }, 0)

  const totalCompletados = muestras.filter(m => m.estado === 'completada').length

  return (
    <div className="space-y-6">
      
      {/* Cabecera y Contadores Analíticos Rápidos */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-headline-md font-bold text-on-surface">Módulo de Ensayos y Resultados</h1>
          <p className="text-body-md text-on-surface-variant mt-1">
            Asignación de parámetros físico-químicos e ingreso de resultados agrupados por Monitoreo.
          </p>
        </div>

        {/* Tarjetas Analíticas Rápidas */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-surface-container border border-outline-variant p-3.5 rounded-2xl text-center min-w-[120px] shadow-sm">
            <span className="material-symbols-outlined text-primary text-2xl">biotech</span>
            <p className="text-headline-sm font-extrabold text-on-surface mt-1">{totalAsignados}</p>
            <p className="text-label-xs text-on-surface-variant font-medium uppercase mt-0.5">Asignados</p>
          </div>
          <div className="bg-surface-container border border-outline-variant p-3.5 rounded-2xl text-center min-w-[120px] shadow-sm">
            <span className="material-symbols-outlined text-yellow-600 text-2xl">pending_actions</span>
            <p className="text-headline-sm font-extrabold text-on-surface mt-1">{totalPendientesReporte}</p>
            <p className="text-label-xs text-on-surface-variant font-medium uppercase mt-0.5">Pendientes</p>
          </div>
          <div className="bg-surface-container border border-outline-variant p-3.5 rounded-2xl text-center min-w-[120px] shadow-sm">
            <span className="material-symbols-outlined text-status-success text-2xl">verified</span>
            <p className="text-headline-sm font-extrabold text-on-surface mt-1">{totalCompletados}</p>
            <p className="text-label-xs text-on-surface-variant font-medium uppercase mt-0.5">Muestras Completadas</p>
          </div>
        </div>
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

      {/* Selector de Pestañas (Tabs) */}
      <div className="flex flex-wrap border-b border-outline-variant gap-1">
        <button
          onClick={() => {
            setActiveTab('asignacion')
            setSelectedMonitoreoId('')
            setSearchMonitoreo('')
            setErrorMsg(null)
          }}
          className={`flex items-center gap-2 px-5 py-3.5 font-bold text-sm border-b-2 transition-all cursor-pointer ${
            activeTab === 'asignacion'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">assignment_add</span>
          Asignación de Ensayos
        </button>
        <button
          onClick={() => {
            setActiveTab('resultados')
            setSelectedMonitoreoId('')
            setSearchMonitoreo('')
            setErrorMsg(null)
          }}
          className={`flex items-center gap-2 px-5 py-3.5 font-bold text-sm border-b-2 transition-all cursor-pointer ${
            activeTab === 'resultados'
              ? 'border-blue-600 text-blue-700 bg-blue-100 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">history_edu</span>
          Reporte de Resultados
        </button>
        <button
          onClick={() => {
            setActiveTab('informes_tecnicos')
            setErrorMsg(null)
          }}
          className={`flex items-center gap-2 px-5 py-3.5 font-bold text-sm border-b-2 transition-all cursor-pointer ${
            activeTab === 'informes_tecnicos'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">verified</span>
          Informe Técnico, Incertidumbre (±U) y Autorización
        </button>
        <button
          onClick={() => {
            setActiveTab('desecho')
            setErrorMsg(null)
          }}
          className={`flex items-center gap-2 px-5 py-3.5 font-bold text-sm border-b-2 transition-all cursor-pointer ${
            activeTab === 'desecho'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">delete_sweep</span>
          Desecho de Muestras (RESPEL)
        </button>
        <button
          onClick={() => {
            setActiveTab('tabla_periodica')
            setErrorMsg(null)
          }}
          className={`flex items-center gap-2 px-5 py-3.5 font-bold text-sm border-b-2 transition-all cursor-pointer ${
            activeTab === 'tabla_periodica'
              ? 'border-primary text-primary bg-primary/5 rounded-t-xl'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-t-xl'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">science</span>
          Tabla Periódica y Calculadora Molar
        </button>
      </div>

      {/* Control Común: Selector Inteligente de Monitoreo con Búsqueda */}
      {(activeTab === 'asignacion' || activeTab === 'resultados') && (
      <div className={`bg-surface-container-lowest rounded-2xl p-5 shadow-sm space-y-4 ${
        activeTab === 'resultados' ? 'border-[4px] border-blue-500 bg-blue-50/20' : 'border border-outline-variant'
      }`}>
        <label className="text-label-md font-bold text-on-surface-variant uppercase flex items-center gap-2">
          <span className="material-symbols-outlined text-lg text-primary">analytics</span>
          Escoger Monitoreo
        </label>
        
        <div ref={dropdownWrapperRef} className="relative max-w-2xl">
          <div className="relative w-full">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none select-none">
              search
            </span>
            <input
              type="text"
              value={searchMonitoreo}
              onChange={(e) => {
                setSearchMonitoreo(e.target.value)
                setDropdownMonitoreoOpen(true)
              }}
              onFocus={() => setDropdownMonitoreoOpen(true)}
              style={{ paddingLeft: '3.5rem' }}
              className="w-full bg-surface-container border border-outline-variant rounded-xl pr-4 py-3.5 text-body-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all font-bold text-primary"
              placeholder="Escribe para buscar monitoreo (ej: MON-1226-001)..."
            />
          </div>

          {dropdownMonitoreoOpen && (
            <div className="absolute left-0 right-0 mt-2 z-50 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xl max-h-60 overflow-y-auto">
              {monitoreosFiltrados.length > 0 ? (
                monitoreosFiltrados.map((mon) => (
                  <button
                    key={mon.id_monitoreo}
                    onClick={() => {
                      setSelectedMonitoreoId(mon.id_monitoreo)
                      setSearchMonitoreo(mon.id_monitoreo)
                      setDropdownMonitoreoOpen(false)
                    }}
                    className="w-full text-left px-4 py-3.5 hover:bg-surface-container transition-colors font-medium text-body-md border-b border-surface-container last:border-b-0 flex items-center justify-between gap-4"
                  >
                    <div className="flex flex-col">
                      <span className="font-bold text-primary text-body-lg">{mon.id_monitoreo}</span>
                      <span className="text-body-sm text-on-surface-variant font-medium mt-0.5">
                        Estación: <span className="font-bold text-on-surface">{mon.estacionNombre}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs bg-secondary/10 text-secondary font-bold uppercase px-2 py-0.5 rounded-full">
                        {mon.cantidadMuestras} {mon.cantidadMuestras === 1 ? 'muestra' : 'muestras'}
                      </span>
                      <span className="text-xs bg-primary/10 text-primary font-bold uppercase px-2 py-0.5 rounded-full">
                        {mon.tipoMatriz}
                      </span>
                    </div>
                  </button>
                ))
              ) : (
                <div className="p-4 text-center text-body-md text-on-surface-variant font-medium">
                  No se encontraron monitoreos.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      )}

      {loading && (activeTab === 'asignacion' || activeTab === 'resultados') ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
          <p className="text-body-md text-on-surface-variant font-medium">Cargando base de datos de Supabase...</p>
        </div>
      ) : activeTab === 'asignacion' ? (
        
        // ==========================================
        // PESTAÑA 1: ASIGNACIÓN DE ENSAYOS
        // ==========================================
        <div className="space-y-6">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-sm overflow-hidden">
            <div className="bg-surface-container px-6 py-4 border-b border-outline-variant flex justify-between items-center">
              <h3 className="text-title-md font-bold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">science</span>
                Muestras en el Monitoreo: <span className="text-primary font-extrabold">{selectedMonitoreoId || 'Ninguno'}</span>
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-label-sm font-bold uppercase px-3 py-1 bg-surface-container-highest text-on-surface rounded-full">
                  Estación: {selectedMonitoreo?.estacionNombre}
                </span>
                <span className="text-label-sm font-bold uppercase px-3 py-1 bg-primary/10 text-primary rounded-full">
                  {muestrasFiltradas.length} {muestrasFiltradas.length === 1 ? 'Muestra' : 'Muestras'}
                </span>
              </div>
            </div>

            {!selectedMonitoreoId ? (
              <div className="p-12 text-center text-body-lg text-on-surface-variant font-medium flex flex-col items-center justify-center gap-2 bg-surface-container-lowest/50">
                <span className="material-symbols-outlined text-4xl text-primary/30">arrow_upward</span>
                <p>Por favor, seleccione un código de monitoreo en el selector superior para listar y asignar los análisis físico-químicos.</p>
              </div>
            ) : muestrasFiltradas.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-container-low border-b border-outline-variant text-label-md font-bold text-on-surface-variant uppercase">
                      <th className="px-6 py-4">Código Muestra</th>
                      <th className="px-6 py-4">Nombre Muestra</th>
                      <th className="px-6 py-4">Fecha Recolección</th>
                      <th className="px-6 py-4 text-center">Estado</th>
                      <th className="px-6 py-4 text-center">Ensayos Asignados</th>
                      <th className="px-6 py-4 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {muestrasFiltradas.map((muestra) => {
                      const ensayosAsignados = Object.keys(muestra.metricas || {}).filter(
                        k => muestra.metricas[k]?.asignado
                      )

                      return (
                        <tr
                          key={muestra.id}
                          className="border-b border-outline-variant/30 hover:bg-surface-container-low/50 transition-colors"
                        >
                          <td className="px-6 py-4.5 font-bold text-body-md">
                            {muestra.estado === 'rechazada' ? (
                              <span className="font-mono text-red-600 font-bold text-xs block">[SIN CÓDIGO ASIGNADO]</span>
                            ) : (
                              <span className="text-primary">{muestra.codigo_interno}</span>
                            )}
                          </td>
                          <td className="px-6 py-4.5 text-body-md font-medium text-on-surface">
                            {muestra.nombre_muestra || (
                              <span className="text-on-surface-variant/50 italic text-xs">Sin nombre</span>
                            )}
                          </td>
                          <td className="px-6 py-4.5 text-body-md text-on-surface-variant font-medium">
                            {new Date(muestra.fecha_recoleccion).toLocaleString('es-ES', {
                              dateStyle: 'medium',
                              timeStyle: 'short'
                            })}
                          </td>
                          <td className="px-6 py-4.5 text-center">
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-xs uppercase border ${
                                muestra.estado === 'completada' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                muestra.estado === 'en_analisis' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                muestra.estado === 'registrada' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                muestra.estado === 'rechazada' ? 'bg-red-50 text-red-700 border-red-200' :
                                'bg-purple-50 text-purple-700 border-purple-200'
                              }`}
                            >
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  muestra.estado === 'completada' ? 'bg-emerald-500' :
                                  muestra.estado === 'en_analisis' ? 'bg-blue-500 animate-pulse' :
                                  muestra.estado === 'registrada' ? 'bg-amber-500' :
                                  muestra.estado === 'rechazada' ? 'bg-red-500' :
                                  'bg-purple-500'
                                }`}
                              ></span>
                              {muestra.estado === 'ingresada' ? 'Ingresada' :
                               muestra.estado === 'registrada' ? 'Registrada' :
                               muestra.estado === 'en_analisis' ? 'En Análisis' :
                               muestra.estado === 'rechazada' ? 'Rechazada' :
                               'Completada'}
                            </span>
                          </td>
                          <td className="px-6 py-4.5 text-center">
                            {muestra.estado === 'rechazada' ? (
                              <span className="text-on-surface-variant/60 text-xs italic font-medium">No Apta</span>
                            ) : (
                              <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full font-bold text-xs ${
                                ensayosAsignados.length > 0
                                  ? 'bg-primary-container text-on-primary-container'
                                  : 'bg-surface-container-highest text-on-surface-variant'
                              }`}>
                                <span className="material-symbols-outlined text-sm">labs</span>
                                {ensayosAsignados.length} Ensayos
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4.5 text-right">
                            {muestra.estado === 'rechazada' ? (
                              <span className="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 font-bold text-xs rounded-full inline-flex items-center gap-1.5 ml-auto">
                                <span className="material-symbols-outlined text-sm">block</span>
                                No Apta
                              </span>
                            ) : (
                              <button
                                onClick={() => handleAbrirAsignacion(muestra)}
                                className="px-4 py-2 bg-primary hover:opacity-95 text-on-primary font-bold text-body-sm rounded-full shadow-sm active:scale-[0.98] transition-all flex items-center gap-1.5 ml-auto cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-sm">biotech</span>
                                Asignar
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-12 text-center text-body-lg text-on-surface-variant font-medium">
                No hay muestras registradas para este monitoreo.
              </div>
            )}
          </div>

          {/* Modal / Panel de Asignación de Ensayos */}
          {asignarModalOpen && targetMuestra && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface/80 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-2xl bg-surface-container-lowest border border-outline-variant rounded-3xl p-6 sm:p-8 shadow-2xl relative animate-scale-up max-h-[90vh] flex flex-col">
                
                {/* Cabecera */}
                <div className="flex items-center justify-between pb-4 border-b border-outline-variant mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                      <span className="material-symbols-outlined text-primary text-2xl">biotech</span>
                    </div>
                    <div>
                      <h2 className="text-headline-sm font-bold text-on-surface">Asignar Análisis Físico-Químicos</h2>
                      <p className="text-body-sm text-on-surface-variant font-medium">
                        Muestra: <span className="text-primary font-bold">{targetMuestra.codigo_interno}</span> ({targetMuestra.nombre_muestra || 'Sin Nombre'})
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      if (window.confirm('¿Estás seguro de que deseas cancelar la asignación? Se perderán los cambios no guardados.')) {
                        setAsignarModalOpen(false)
                        setTargetMuestra(null)
                      }
                    }}
                    className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant hover:text-on-surface cursor-pointer focus:outline-none"
                  >
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </div>

                {/* Contenido Desplazable */}
                <div className="overflow-y-auto flex-grow pr-1 space-y-6">
                  {/* Listado de Ensayos Disponibles */}
                  <div className="space-y-3.5">
                    <h3 className="text-title-sm font-bold text-on-surface uppercase tracking-wide flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-sm text-primary">checklist</span>
                      Selección de Parámetros Físico-Químicos
                    </h3>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {catalogoEnsayos.map((ensayo) => {
                        const isChecked = tempAsignados[ensayo.nombre] || false

                        return (
                          <div
                            key={ensayo.id}
                            onClick={() => {
                              setTempAsignados(prev => ({
                                ...prev,
                                [ensayo.nombre]: !isChecked
                              }))
                            }}
                            className={`flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer select-none ${
                              isChecked
                                ? 'bg-emerald-50/90 border-emerald-500 text-emerald-950 shadow-sm ring-1 ring-emerald-500/20'
                                : 'bg-surface-container-low border-outline-variant/40 hover:bg-surface-container hover:border-outline-variant'
                            }`}
                          >
                            <div className="space-y-0.5">
                              <p className={`text-body-md font-bold ${isChecked ? 'text-emerald-900' : 'text-on-surface'}`}>{ensayo.nombre}</p>
                              {ensayo.metodo && (
                                <p className={`text-[10px] font-bold italic ${isChecked ? 'text-emerald-700' : 'text-primary'}`}>
                                  Método: {ensayo.metodo}
                                </p>
                              )}
                              <p className="text-label-sm text-on-surface-variant font-medium">
                                Unidad: <span className={`font-bold ${isChecked ? 'text-emerald-700' : 'text-primary'}`}>{ensayo.unidad}</span>
                                {ensayo.limite_min !== null || ensayo.limite_max !== null ? (
                                  <span className="ml-2 bg-surface-container-highest px-1.5 py-0.5 rounded text-[9px] uppercase font-bold text-on-surface-variant">
                                    Límite: {ensayo.limite_min !== null ? `>= ${ensayo.limite_min}` : ''} {ensayo.limite_max !== null ? `<= ${ensayo.limite_max}` : ''}
                                  </span>
                                ) : null}
                              </p>
                            </div>
                            
                            {/* Toggle visual */}
                            <div className={`w-11 h-6 rounded-full p-0.5 border transition-colors duration-200 ease-in-out flex items-center ${
                              isChecked ? 'bg-emerald-100 border-emerald-300' : 'bg-outline-variant/50 border-transparent'
                            }`}>
                              <div className={`w-5 h-5 rounded-full shadow-md transform duration-200 ease-in-out ${
                                isChecked ? 'translate-x-5 bg-emerald-600' : 'translate-x-0 bg-white'
                              }`}></div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>

                {/* Mensaje de Error (Ubicado junto al botón de guardar para mayor visibilidad) */}
                {errorMsg && (
                  <div className="mt-2 mb-2 p-3.5 rounded-xl bg-error/10 border border-error/20 flex items-start gap-3 animate-in fade-in zoom-in duration-300">
                    <span className="material-symbols-outlined text-error mt-0.5">error</span>
                    <p className="text-body-md text-error font-semibold">{errorMsg}</p>
                  </div>
                )}

                {/* Acciones */}
                <div className="pt-4 border-t border-outline-variant mt-2 flex justify-end gap-3">
                  <button
                    onClick={() => {
                      if (window.confirm('¿Estás seguro de que deseas cancelar la asignación? Se perderán los cambios no guardados.')) {
                        setAsignarModalOpen(false)
                        setTargetMuestra(null)
                      }
                    }}
                    className="px-5 py-3 border border-outline-variant hover:bg-surface-container text-on-surface-variant font-bold text-body-md rounded-full active:scale-[0.98] transition-all cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleGuardarAsignacion}
                    disabled={isSubmitting}
                    className="px-6 py-3 bg-primary hover:opacity-95 text-on-primary font-bold text-body-md rounded-full shadow-md active:scale-[0.98] transition-all flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? 'Guardando...' : 'Guardar Asignación'}
                    <span className="material-symbols-outlined">save</span>
                  </button>
                </div>

              </div>
            </div>
          )}
        </div>
      ) : activeTab === 'resultados' ? (
        
        // ==========================================
        // PESTAÑA 2: REPORTE DE RESULTADOS
        // ==========================================
        <div className="bg-surface-container-lowest border-[4px] border-blue-500 rounded-2xl shadow-sm overflow-hidden">
          <div className="bg-surface-container px-6 py-4 border-b border-outline-variant flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h3 className="text-title-md font-bold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary">history_edu</span>
              Ingreso de Resultados del Monitoreo: <span className="text-secondary font-extrabold">{selectedMonitoreoId || 'Ninguno'}</span>
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-label-sm font-bold uppercase px-3 py-1 bg-surface-container-highest text-on-surface rounded-full">
                Estación: {selectedMonitoreo?.estacionNombre || 'Sin Seleccionar'}
              </span>
              <span className="text-label-sm font-bold uppercase px-3 py-1 bg-secondary/10 text-secondary rounded-full">
                {muestrasConEnsayosAsignados.length} {muestrasConEnsayosAsignados.length === 1 ? 'Muestra Asignada' : 'Muestras Asignadas'}
              </span>
              {(() => {
                const esAdminDirCoord = userRole === 'admin' || userRole === 'director' || userRole === 'coordinador';
                if (!esAdminDirCoord) return null;

                const todasMuestrasListasOAprobadas = muestrasConEnsayosAsignados.length > 0 && muestrasConEnsayosAsignados.every(
                  m => m.estado === 'completada' || m.aprobada
                );

                const todasMuestrasAprobadas = muestrasConEnsayosAsignados.length > 0 && muestrasConEnsayosAsignados.every(
                  m => m.aprobada
                );

                if (todasMuestrasAprobadas) {
                  return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-xs uppercase bg-emerald-100 text-emerald-800 border border-emerald-300">
                      <span className="material-symbols-outlined text-xs">check_circle</span>
                      ✓ Lote Autorizado
                    </span>
                  );
                }

                if (todasMuestrasListasOAprobadas) {
                  return (
                    <button
                      onClick={handleAprobarMonitoreoCompleto}
                      disabled={isSubmitting}
                      className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-label-sm rounded-full shadow-sm active:scale-[0.98] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-xs">verified</span>
                      Aprobar Lote Completo
                    </button>
                  );
                }

                // Si hay muestras que aún no están listas (ej: "en_analisis" o "registrada"), el botón se muestra deshabilitado indicando que falta completar el lote.
                return (
                  <button
                    disabled
                    className="px-4 py-1.5 bg-surface-container-highest text-on-surface-variant/40 font-bold text-label-sm rounded-full border border-outline-variant/30 flex items-center gap-1.5 cursor-not-allowed select-none opacity-60"
                    title="El lote completo podrá ser aprobado una vez que todas las muestras asignadas estén completadas."
                  >
                    <span className="material-symbols-outlined text-xs">lock</span>
                    Aprobar Lote (Pendiente)
                  </button>
                );
              })()}
            </div>
          </div>

          {!selectedMonitoreoId ? (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-12 text-center text-body-lg text-on-surface-variant font-medium flex flex-col items-center justify-center gap-2">
              <span className="material-symbols-outlined text-4xl text-secondary/40">arrow_upward</span>
              <p>Por favor, seleccione un código de monitoreo en el selector superior para reportar los resultados analíticos.</p>
            </div>
          ) : muestrasConEnsayosAsignados.length > 0 ? (
            <div className="divide-y divide-outline-variant/40 bg-surface-container-lowest">
              {muestrasConEnsayosAsignados.map((muestra) => {
                const metricas = muestra.metricas || {}
                const valoresMuestra = resultadosForm[muestra.id] || {}

                return (
                  <div
                    key={muestra.id}
                    className="p-6 sm:p-8 space-y-6 hover:bg-surface-container-lowest/40 transition-colors"
                  >
                    
                    {/* Encabezado de la Muestra */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-outline-variant/30 pb-4 gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <h4 className="text-title-lg font-bold">
                            {muestra.estado === 'rechazada' ? (
                              <span className="text-red-600 font-mono">[SIN CÓDIGO ASIGNADO]</span>
                            ) : (
                              <span className="text-secondary">{muestra.codigo_interno}</span>
                            )}
                          </h4>
                          {typeof metricas?._codigo_analisis_fis === 'string' && metricas._codigo_analisis_fis && (
                            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {metricas._codigo_analisis_fis}
                            </span>
                          )}
                          <span className="text-body-sm text-on-surface-variant font-medium">
                            • {muestra.nombre_muestra || 'Sin Nombre'}
                          </span>
                        </div>
                        <p className="text-label-sm text-on-surface-variant font-medium mt-0.5">
                          Fecha Recolección: {new Date(muestra.fecha_recoleccion).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' })}
                        </p>
                      </div>

                      {/* Estado */}
                      <div className="flex items-center gap-2 flex-wrap">
                        {muestra.aprobada ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-bold text-xs uppercase bg-emerald-100 text-emerald-800 border border-emerald-300">
                            <span className="material-symbols-outlined text-[14px]">verified</span>
                            ✓ Resultados Aprobados
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-xs uppercase border ${
                              muestra.estado === 'completada' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                              muestra.estado === 'en_analisis' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                              muestra.estado === 'registrada' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                              muestra.estado === 'rechazada' ? 'bg-red-50 text-red-700 border-red-200' :
                              'bg-purple-50 text-purple-700 border-purple-200'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                muestra.estado === 'completada' ? 'bg-emerald-500' :
                                muestra.estado === 'en_analisis' ? 'bg-blue-500 animate-pulse' :
                                muestra.estado === 'registrada' ? 'bg-amber-500' :
                                muestra.estado === 'rechazada' ? 'bg-red-500' :
                                'bg-purple-500'
                              }`}
                            ></span>
                            {muestra.estado === 'ingresada' ? 'Ingresada' :
                             muestra.estado === 'registrada' ? 'Registrada' :
                             muestra.estado === 'en_analisis' ? 'En Análisis' :
                             muestra.estado === 'rechazada' ? 'Rechazada' :
                             'Completada'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Grilla de Parámetros Físico-Químicos */}
                    <div className="space-y-4">
                      <h5 className="text-label-sm font-bold text-on-surface-variant uppercase tracking-wide flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-sm text-secondary">edit_document</span>
                        Resultados de Parámetros Asignados (Se muestran únicamente los ensayos asignados a esta muestra)
                      </h5>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
                        {(() => {
                          const ensayosAsignados = catalogoEnsayos.filter(ensayo => metricas[ensayo.nombre]?.asignado)
                          
                          if (ensayosAsignados.length === 0) {
                            return (
                              <p className="text-body-sm text-on-surface-variant font-medium italic col-span-full">
                                No se han asignado ensayos a esta muestra aún.
                              </p>
                            )
                          }

                          return ensayosAsignados.map((ensayo) => {
                            const metrica = metricas[ensayo.nombre]
                            const valor = valoresMuestra[ensayo.nombre] || ''
                            const isReadOnly = muestra.aprobada || muestra.estado === 'completada' || metrica?.aprobado === true

                            return (
                              <div
                                key={ensayo.id}
                                className={`p-6 rounded-2xl border transition-all flex flex-col justify-between gap-5 shadow-sm ${
                                  metrica?.fecha_analisis 
                                    ? (metrica?.aprobado === false ? 'bg-red-50/50 border-[2px] border-red-300' : 'bg-status-success/5 border-[4px] border-status-success')
                                    : 'bg-surface-container-low border-outline-variant/60'
                                } ${isReadOnly ? 'opacity-85' : ''}`}
                              >
                                <div className="flex justify-between items-start gap-2">
                                  <div className="space-y-0.5">
                                    <label
                                      htmlFor={`input-${muestra.id}-${ensayo.nombre}`}
                                      className="text-body-md font-bold block text-on-surface"
                                    >
                                      {ensayo.nombre}
                                    </label>
                                    {ensayo.metodo && (
                                      <p className="text-[10px] text-secondary font-bold italic">
                                        Método: {ensayo.metodo}
                                      </p>
                                    )}
                                    <p className="text-[10px] text-on-surface-variant font-medium">
                                      Límites: {ensayo.limite_min !== null ? `>= ${ensayo.limite_min}` : ''} {ensayo.limite_max !== null ? `<= ${ensayo.limite_max}` : ''} {ensayo.limite_min === null && ensayo.limite_max === null ? 'Sin límites' : ''}
                                    </p>
                                  </div>

                                  <div className="flex flex-col items-end gap-1">
                                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full font-bold text-[9px] uppercase tracking-wide border bg-secondary/10 text-secondary border-secondary/20">
                                      <span className="material-symbols-outlined text-[10px]">check</span>
                                      Asignado
                                    </span>
                                    {metrica?.aprobado === false && (
                                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full font-bold text-[9px] uppercase tracking-wide border bg-red-100 text-red-700 border-red-200">
                                        <span className="material-symbols-outlined text-[10px]">error</span>
                                        En revisión
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Input de resultado */}
                                <div className="flex items-center gap-3 w-full">
                                  <div className="relative flex-grow">
                                    <input
                                      id={`input-${muestra.id}-${ensayo.nombre}`}
                                      type="text"
                                      disabled={isReadOnly}
                                      value={valor}
                                      onChange={(e) => {
                                        const newVal = e.target.value
                                        setResultadosForm(prev => {
                                          const updated = { ...prev, [muestra.id]: { ...prev[muestra.id], [ensayo.nombre]: newVal } }
                                          // Revisar si hay algún cambio respecto al valor guardado en BD para cualquier ensayo
                                          const metricasBD = muestra.metricas || {}
                                          const hasDiff = catalogoEnsayos.some(e => {
                                            const m2 = metricasBD[e.nombre]
                                            if (!m2?.asignado) return false
                                            const formVal = e.nombre === ensayo.nombre ? newVal : (updated[muestra.id]?.[e.nombre] ?? '')
                                            const bdVal = m2?.resultado !== undefined && m2?.resultado !== null ? String(m2.resultado) : ''
                                            return formVal !== bdVal && formVal !== ''
                                          })
                                          setHasChanges(prev2 => ({ ...prev2, [muestra.id]: hasDiff }))
                                          return updated
                                        })
                                      }}
                                      onBlur={() => {
                                        const currentVal = resultadosForm[muestra.id]?.[ensayo.nombre];
                                        const dbVal = metrica?.resultado?.toString() || '';
                                        
                                        let finalVal = currentVal;
                                        if (finalVal && finalVal.endsWith('.')) {
                                          finalVal = finalVal.slice(0, -1);
                                        }
                                        
                                        if (finalVal === '' || finalVal === undefined) {
                                          // Revertir si está vacío
                                          finalVal = dbVal;
                                        }

                                        if (finalVal !== currentVal) {
                                          setResultadosForm(prev => ({
                                            ...prev,
                                            [muestra.id]: {
                                              ...prev[muestra.id],
                                              [ensayo.nombre]: finalVal
                                            }
                                          }));
                                        }
                                      }}
                                      className={`w-full border rounded-xl px-5 py-3.5 font-bold text-body-lg outline-none transition-all ${
                                        isReadOnly
                                          ? 'bg-surface-container-highest/60 border-outline-variant/20 text-on-surface-variant/50 cursor-not-allowed select-none placeholder:text-on-surface-variant/40'
                                          : 'bg-surface-container-lowest border-outline-variant focus:ring-2 focus:ring-secondary focus:border-transparent text-secondary'
                                      }`}
                                      placeholder={isReadOnly ? 'Aprobado' : 'Ingrese valor'}
                                    />
                                  </div>
                                  <span className={`border font-extrabold text-body-md px-4 py-3.5 rounded-xl select-none flex items-center justify-center min-w-[85px] text-center shadow-sm ${
                                    isReadOnly
                                      ? 'bg-surface-container-highest/60 text-on-surface-variant/30 border-outline-variant/20'
                                      : 'bg-secondary/10 text-secondary border-secondary/20'
                                  }`}>
                                    {ensayo.unidad}
                                  </span>
                                </div>

                                {/* Fecha de análisis si ya tiene resultado */}
                                {metrica?.fecha_analisis && (
                                  <div className="flex items-start gap-2 mt-2">
                                    <span className={`material-symbols-outlined text-[24px] ${metrica.aprobado === false ? 'text-red-600' : 'text-status-success'}`}>
                                      {metrica.aprobado === false ? 'warning' : 'check_circle'}
                                    </span>
                                    <div className="flex flex-col">
                                      <p className={`text-[16px] font-bold italic ${metrica.aprobado === false ? 'text-red-700' : 'text-status-success'}`}>
                                        Análisis ingresado
                                      </p>
                                      <p className="text-[14px] font-medium text-on-surface-variant">
                                        ({new Date(metrica.fecha_analisis).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })})
                                      </p>
                                    </div>
                                  </div>
                                )}
                                
                                {/* Observaciones de rechazo o Etiqueta de aprobado */}
                                {metrica?.aprobado === false && metrica?.observaciones && (
                                  <div className="mt-2 p-3 bg-red-50 border border-red-100 rounded-xl">
                                    <p className="text-xs text-red-700 font-medium">
                                      <span className="font-bold flex items-center gap-1 mb-1"><span className="material-symbols-outlined text-[14px]">feedback</span> Observación del Director:</span> 
                                      {metrica.observaciones}
                                    </p>
                                  </div>
                                )}
                                
                                {metrica?.aprobado === true && (
                                  <div className="flex items-start gap-2 mt-2 pt-2 border-t border-blue-200">
                                    <span className="material-symbols-outlined text-[24px] text-blue-600">verified</span>
                                    <div className="flex flex-col">
                                      <p className="text-[16px] font-bold italic text-blue-700">
                                        Análisis aprobado
                                      </p>
                                      <p className="text-[14px] font-medium text-on-surface-variant">
                                        ({new Date(String(metrica?.fecha_aprobacion || muestra.metricas?._fecha_aprobacion || metrica?.fecha_analisis || muestra.created_at)).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })})
                                      </p>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )
                          })
                        })()}
                      </div>
                    </div>

                    {/* Acciones de la Tarjeta */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pt-4 border-t border-outline-variant/30 gap-4">
                      {muestra.aprobada ? (
                        // ── CASO 1: APROBADA por Director ──
                        <div className="flex items-center gap-2 text-emerald-800 font-bold text-body-md bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-xl w-full">
                          <span className="material-symbols-outlined text-emerald-600">verified</span>
                          <div>
                            <span>Resultados Aprobados</span>
                            {muestra.metricas?._fecha_aprobacion && (
                              <span className="ml-2 text-[13px] font-medium text-emerald-700">
                                — {new Date(String(muestra.metricas._fecha_aprobacion)).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : muestra.estado === 'completada' ? (
                        // ── CASO 2: ENVIADA A REVISIÓN (completada pero no aprobada) ──
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full">
                          <div className="flex items-center gap-2 text-amber-800 font-bold text-body-md bg-amber-50 border border-amber-200 px-4 py-2 rounded-xl flex-1">
                            <span className="material-symbols-outlined text-amber-600">pending_actions</span>
                            Resultados enviados a Revisión
                          </div>
                          {/* Botón Aprobar (Redirección) solo para admin / director */}
                          {(userRole === 'admin' || userRole === 'director') && (
                            <button
                              onClick={() => router.push('/revision')}
                              className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-body-md rounded-full shadow-md active:scale-[0.98] transition-all flex items-center gap-1.5 cursor-pointer"
                            >
                              <span className="material-symbols-outlined">rule</span>
                              Revisar Muestra
                            </button>
                          )}
                        </div>
                      ) : (
                        // ── CASO 3: EN ANÁLISIS — controles activos ──
                        <>
                          {/* Checkbox Inteligente para finalizar la muestra */}
                          <label className="flex items-center gap-3 select-none cursor-pointer group">
                            <input
                              type="checkbox"
                              checked={completarMuestraToggle[muestra.id] || false}
                              onChange={(e) => {
                                const isChecking = e.target.checked;
                                
                                if (isChecking) {
                                  // Validar que todos los ensayos asignados tengan resultado
                                  const ensayosFaltantes = catalogoEnsayos.filter(ensayo => {
                                    const metrica = muestra.metricas?.[ensayo.nombre];
                                    if (!metrica?.asignado) return false;
                                    
                                    const currentVal = resultadosForm[muestra.id]?.[ensayo.nombre] || '';
                                    const dbVal = metrica.resultado;
                                    
                                    const hasDbVal = dbVal !== undefined && dbVal !== null && dbVal !== '';
                                    const isSavedAndUnchanged = hasDbVal && currentVal === dbVal.toString();
                                    
                                    return !isSavedAndUnchanged;
                                  });

                                  if (ensayosFaltantes.length > 0) {
                                    e.preventDefault();
                                    const nombresFaltantes = ensayosFaltantes.map(e => e.nombre).join(', ');
                                    setErrorMsg(`No se puede marcar como completada. Faltan resultados para: ${nombresFaltantes}.`);
                                    setCompletarMuestraToggle(prev => ({ ...prev, [muestra.id]: true }));
                                    setTimeout(() => {
                                      setCompletarMuestraToggle(prev => ({ ...prev, [muestra.id]: false }));
                                    }, 10);
                                    setTimeout(() => setErrorMsg(null), 5000);
                                    return;
                                  }
                                }

                                setCompletarMuestraToggle(prev => ({
                                  ...prev,
                                  [muestra.id]: isChecking
                                }))
                              }}
                              className="w-5 h-5 rounded border-outline-variant text-secondary focus:ring-secondary transition-all cursor-pointer group-hover:border-secondary"
                            />
                            <div className="space-y-0.5">
                              <span className="text-body-md font-bold text-on-surface group-hover:text-secondary transition-colors">
                                Marcar muestra como Completada
                              </span>
                              <p className="text-[10px] text-on-surface-variant font-medium">
                                Los resultados pasarán a ser finales y se habilitará la aprobación del Director.
                              </p>
                            </div>
                          </label>

                          <div className="flex items-center gap-2 ml-auto w-full sm:w-auto justify-end">
                            {/* Botón de Guardado — solo activo si hay cambios o si admin */}
                            <button
                              onClick={() => handleGuardarResultados(muestra.id)}
                              disabled={
                                isSubmitting ||
                                (userRole !== 'admin' && !hasChanges[muestra.id] && !completarMuestraToggle[muestra.id])
                              }
                              title={
                                userRole !== 'admin' && !hasChanges[muestra.id] && !completarMuestraToggle[muestra.id]
                                  ? 'Modifica al menos un resultado para habilitar el guardado'
                                  : 'Guardar Resultados'
                              }
                              className="px-6 py-3 bg-secondary hover:opacity-95 text-on-secondary font-bold text-body-md rounded-full shadow-md active:scale-[0.98] transition-all flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                              {isSubmitting ? 'Guardando...' : 'Guardar Resultados'}
                              <span className="material-symbols-outlined">save</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                  </div>
                )
              })}
            </div>
          ) : (
            <div className="p-12 text-center text-body-lg text-on-surface-variant font-medium bg-surface-container-lowest/50">
              No hay muestras con ensayos asignados en este monitoreo. Asigne ensayos en la pestaña correspondiente primero.
            </div>
          )}

          {/* Modal de Doble Verificación Personalizado */}
          {confirmCompletarOpen && completarMuestraTargetId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface/85 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-3xl p-6 sm:p-8 shadow-2xl relative animate-scale-up text-center space-y-6">
                
                {/* Ícono de Advertencia Animado */}
                <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto animate-pulse">
                  <span className="material-symbols-outlined text-4xl">warning</span>
                </div>

                <div className="space-y-2">
                  <h3 className="text-headline-sm font-bold text-on-surface">¿Cerrar Análisis de Muestra?</h3>
                  <p className="text-body-md text-on-surface-variant font-medium leading-relaxed text-center">
                    Estás a punto de marcar la muestra <span className="text-secondary font-extrabold">{muestras.find(m => m.id === completarMuestraTargetId)?.codigo_interno}</span> como <span className="text-emerald-700 font-extrabold">Completada</span>.
                  </p>
                  <div className="text-body-sm text-on-surface-variant font-medium leading-relaxed bg-surface-container p-4 rounded-2xl border border-outline-variant/30 text-left space-y-1">
                    <p className="text-amber-800 font-bold">⚠️ Nota Importante:</p>
                    <p>Los resultados pasarán a ser finales y se enviarán al panel del Director para su aprobación definitiva. No podrás editar los datos una vez aprobados.</p>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    onClick={() => {
                      setConfirmCompletarOpen(false)
                      setCompletarMuestraTargetId(null)
                    }}
                    className="px-5 py-3 border border-outline-variant hover:bg-surface-container text-on-surface-variant font-bold text-body-md rounded-full active:scale-[0.98] transition-all flex-1 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={async () => {
                      const id = completarMuestraTargetId
                      setConfirmCompletarOpen(false)
                      setCompletarMuestraTargetId(null)
                      await ejecutarGuardarResultados(id)
                    }}
                    className="px-5 py-3 bg-secondary hover:opacity-95 text-on-secondary font-bold text-body-md rounded-full shadow-md active:scale-[0.98] transition-all flex-1 cursor-pointer"
                  >
                    Sí, Completar
                  </button>
                </div>

              </div>
            </div>
          )}
          {/* Modal de Doble Verificación Personalizado para Lote Completo */}
          {confirmAprobarLoteOpen && selectedMonitoreoId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface/85 backdrop-blur-sm animate-fade-in">
              <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-3xl p-6 sm:p-8 shadow-2xl relative animate-scale-up text-center space-y-6">
                
                {/* Ícono de Advertencia Animado */}
                <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto animate-pulse">
                  <span className="material-symbols-outlined text-4xl">verified</span>
                </div>

                <div className="space-y-2">
                  <h3 className="text-headline-sm font-bold text-on-surface">¿Aprobar Lote Completo?</h3>
                  <p className="text-body-md text-on-surface-variant font-medium leading-relaxed text-center">
                    Estás a punto de autorizar y aprobar de forma masiva todas las muestras del monitoreo <span className="text-primary font-extrabold">{selectedMonitoreoId}</span>.
                  </p>
                  <div className="text-body-sm text-on-surface-variant font-medium leading-relaxed bg-surface-container p-4 rounded-2xl border border-outline-variant/30 text-left space-y-1">
                    <p className="text-emerald-800 font-bold">⚠️ Nota de Auditoría LIMS:</p>
                    <p>Esta acción es definitiva. Al aprobar el lote completo, los resultados de todas las muestras asociadas se bloquearán permanentemente como de Solo Lectura para cumplir con las normativas internacionales de auditoría.</p>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    onClick={() => {
                      setConfirmAprobarLoteOpen(false)
                    }}
                    className="px-5 py-3 border border-outline-variant hover:bg-surface-container text-on-surface-variant font-bold text-body-md rounded-full active:scale-[0.98] transition-all flex-1 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={async () => {
                      setConfirmAprobarLoteOpen(false)
                      await ejecutarAprobarMonitoreoCompleto()
                    }}
                    className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-body-md rounded-full shadow-md active:scale-[0.98] transition-all flex-1 cursor-pointer"
                  >
                    Sí, Aprobar Lote
                  </button>
                </div>

              </div>
            </div>
          )}
        </div>
      ) : activeTab === 'informes_tecnicos' ? (
        <LimsCrudModule
          collectionName="lab_informes_tecnicos"
          title="Resultados por Ensayo, Cálculo de Incertidumbre (±U), Análisis Pendientes, Informe Técnico y Autorización Informe"
          subtitle="Consolidación de dictámenes técnicos de conformidad con regla de decisión ILAC-G8, incertidumbre expandida k=2 y firma de autorización"
          isoClause="ISO/IEC 17025:2017 Numeral 7.6 & 7.8"
          createButtonLabel="Nuevo Dictamen / Informe Técnico"
          fields={[
            { name: 'codigo', label: 'Código Informe Técnico', required: true, placeholder: 'Ej. INF-2026-0142' },
            { name: 'muestra_codigo', label: 'Código Muestra / Lote Evaluado', required: true, placeholder: 'Ej. LIMS-2026-0184' },
            { name: 'cliente', label: 'Cliente / Solicitante', required: true, placeholder: 'Ej. Acueducto y Alcantarillado Regional S.A. E.S.P.' },
            { name: 'estacion', label: 'Estación / Punto de Muestreo', required: true, placeholder: 'Ej. Bocatoma Río Cauca' },
            { name: 'fecha_emision', label: 'Fecha de Emisión / Dictamen', type: 'date', required: true },
            { name: 'norma_evaluada', label: 'Norma Ambiental Evaluada', type: 'select', required: true, options: ['Resolución 0631 de 2015 MADS', 'Resolución 2115 de 2007 (IRCA)', 'Resolución 0883 de 2018 (Marino)', 'Decreto 1076 de 2015'] },
            { name: 'regla_decision_iso', label: 'Regla de Decisión e Incertidumbre (±U)', type: 'select', required: true, options: ['Aceptación Simple (ILAC-G8 w=0, k=2)', 'Banda de Guarda No Binaria (ILAC-G8, k=2)', 'Banda de Guarda Conservadora (+U)', 'Sin Declaración de Conformidad'] },
            { name: 'firmado_por', label: 'Autorizado / Firmado Por', required: true, placeholder: 'Ej. Dr. Alejandro Vargas (Director Técnico)' },
            { name: 'sello_acreditacion', label: 'Uso Símbolo Acreditación', type: 'select', required: true, options: ['Con Símbolo ONAC / IDEAM', 'Sin Símbolo (Parámetros no acreditados)'] },
            { name: 'estado', label: 'Estado de Autorización', type: 'select', required: true, options: ['Análisis Pendientes', 'En Revisión Coordinación', 'Autorizado y Firmado', 'Enmendado con Suplemento'] },
            { name: 'concepto_conformidad', label: 'Concepto Técnico de Conformidad y Resumen de Incertidumbre (±U)', type: 'textarea', required: true, fullWidth: true, placeholder: 'Ej. CUMPLE (14/14 parámetros dentro del VMP aplicando regla ILAC-G8 con incertidumbre expandida k=2 al 95% de confianza)' },
          ]}
          columns={[
            { key: 'codigo', label: 'Informe' },
            { key: 'muestra_codigo', label: 'Muestra' },
            { key: 'cliente', label: 'Cliente' },
            { key: 'estacion', label: 'Estación' },
            { key: 'norma_evaluada', label: 'Norma Evaluada' },
            { key: 'concepto_conformidad', label: 'Concepto y ±U' },
            { key: 'regla_decision_iso', label: 'Regla Decisión' },
            { key: 'firmado_por', label: 'Autorizado Por' },
          ]}
        />
      ) : activeTab === 'desecho' ? (
        <LimsCrudModule
          collectionName="lab_desecho_muestras"
          title="Desecho de Muestras - Relación de Muestras para ser Desechadas (RESPEL)"
          subtitle="Control de retención de contramuestras, neutralización fisicoquímica o inactivación en autoclave y actas de disposición final"
          isoClause="ISO/IEC 17025:2017 Numeral 7.4.4"
          createButtonLabel="Registrar Acta de Desecho de Muestras"
          fields={[
            { name: 'codigo', label: 'Código Acta Desecho', required: true, placeholder: 'Ej. DES-2026-009' },
            { name: 'lote_muestras', label: 'Relación de Muestras / Lote a Desechar', required: true, placeholder: 'Ej. LIMS-2026-0110 al LIMS-2026-0128 (19 muestras)' },
            { name: 'matriz', label: 'Matriz / Tipo de Residuo', required: true, placeholder: 'Ej. Agua Residual Industrial y Lodos' },
            { name: 'fecha_ingreso_original', label: 'Fecha Ingreso Original Lote', type: 'date', required: true },
            { name: 'fecha_disposicion', label: 'Fecha de Baja / Disposición', type: 'date', required: true },
            { name: 'tratamiento_previo', label: 'Tratamiento Previo en Laboratorio', type: 'select', required: true, options: ['Neutralización ácido-base a pH 7.0', 'Inactivación en Autoclave 121°C x 30 min', 'Precipitación química de metales pesados', 'Almacenamiento en bidón RESPEL halogenados', 'Disposición directa con gestor autorizado'] },
            { name: 'gestor_ambiental', label: 'Gestor Ambiental Autorizado (RESPEL)', required: true, placeholder: 'Ej. Ecogestión Ambiental S.A. E.S.P.' },
            { name: 'acta_respel_nro', label: 'Certificado / Manifiesto RESPEL Nro.', required: true, placeholder: 'Ej. ACTA-RESPEL-8841' },
            { name: 'autorizado_por', label: 'Autorizado Por', required: true, placeholder: 'Ej. Coord. Calidad / Dir. Laboratorio' },
            { name: 'estado', label: 'Estado de Disposición', type: 'select', required: true, options: ['En Retención Temporal', 'Programado para Baja', 'Desechado con Acta'] },
          ]}
          columns={[
            { key: 'codigo', label: 'Código' },
            { key: 'lote_muestras', label: 'Relación de Muestras' },
            { key: 'matriz', label: 'Matriz' },
            { key: 'fecha_ingreso_original', label: 'F. Ingreso' },
            { key: 'fecha_disposicion', label: 'F. Desecho' },
            { key: 'tratamiento_previo', label: 'Tratamiento Previo' },
            { key: 'gestor_ambiental', label: 'Gestor RESPEL' },
            { key: 'acta_respel_nro', label: 'Acta Nro.' },
          ]}
        />
      ) : (
        <div className="space-y-6 animate-fade-in">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-outline-variant/40 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                    LIMS-17025 · Referencia Química Analítica
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                    IUPAC / Standard Methods 24th Ed.
                  </span>
                </div>
                <h3 className="text-title-lg font-bold text-on-surface mt-1">
                  Tabla Periódica Interactiva de Laboratorio y Calculadora Estequiométrica
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Consulta rápida de masas atómicas oficiales IUPAC, números CAS, métodos normalizados en matriz agua y preparación de estándares molares.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                <input
                  type="text"
                  value={busquedaElemento}
                  onChange={(e) => setBusquedaElemento(e.target.value)}
                  placeholder="Buscar elemento, símbolo o CAS..."
                  className="bg-surface-container border border-outline-variant rounded-xl px-3.5 py-2 text-xs font-medium outline-none focus:ring-2 focus:ring-primary"
                />
                <select
                  value={filtroCatElemento}
                  onChange={(e) => setFiltroCatElemento(e.target.value)}
                  className="bg-surface-container border border-outline-variant rounded-xl px-3 py-2 text-xs font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="TODAS">Todas las Categorías ({ELEMENTOS_LABORATORIO.length})</option>
                  <option value="Metal Pesado">Metales Pesados Regulados</option>
                  <option value="Alcalino / Alcalinotérreo">Alcalinos / Alcalinotérreos</option>
                  <option value="No Metal / Nutriente">No Metales / Nutrientes</option>
                  <option value="Halógeno">Halógenos</option>
                  <option value="Metaloide / Otro">Metaloides / Otros</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Rejilla de Elementos */}
              <div className="lg:col-span-2 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                {ELEMENTOS_LABORATORIO.filter((el) => {
                  const matchCat = filtroCatElemento === 'TODAS' || el.categoria === filtroCatElemento
                  const q = busquedaElemento.toLowerCase()
                  const matchQ = !q || el.nombre.toLowerCase().includes(q) || el.simbolo.toLowerCase().includes(q) || el.cas.includes(q)
                  return matchCat && matchQ
                }).map((el) => {
                  const isSelected = selectedElemento.z === el.z
                  const catBadge =
                    el.categoria === 'Metal Pesado'
                      ? 'border-rose-300 bg-rose-50/70 text-rose-900'
                      : el.categoria === 'Alcalino / Alcalinotérreo'
                        ? 'border-amber-300 bg-amber-50/70 text-amber-900'
                        : el.categoria === 'Halógeno'
                          ? 'border-purple-300 bg-purple-50/70 text-purple-900'
                          : el.categoria === 'Metaloide / Otro'
                            ? 'border-cyan-300 bg-cyan-50/70 text-cyan-900'
                            : 'border-emerald-300 bg-emerald-50/70 text-emerald-900'
                  return (
                    <button
                      key={el.z}
                      type="button"
                      onClick={() => {
                        setSelectedElemento(el)
                        setCalcPm(String(el.masa))
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${catBadge} ${
                        isSelected ? 'ring-2 ring-primary scale-[1.03] shadow-md' : 'hover:scale-[1.02] hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full text-[10px] font-mono font-bold opacity-80">
                        <span>Z={el.z}</span>
                        <span>{el.masa}</span>
                      </div>
                      <div className="my-1 text-2xl font-black tracking-tight">{el.simbolo}</div>
                      <div className="text-[11px] font-bold truncate">{el.nombre}</div>
                    </button>
                  )
                })}
              </div>

              {/* Panel de Detalle del Elemento y Calculadora Molar */}
              <div className="space-y-4">
                <div className="bg-surface-container-low border border-outline-variant rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-primary">{selectedElemento.categoria}</span>
                      <h4 className="text-xl font-black text-on-surface">
                        {selectedElemento.nombre} ({selectedElemento.simbolo})
                      </h4>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-primary text-on-primary flex flex-col items-center justify-center font-black shadow-sm">
                      <span className="text-[9px] leading-none opacity-80">{selectedElemento.z}</span>
                      <span className="text-lg leading-tight">{selectedElemento.simbolo}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-outline-variant/40">
                    <div className="bg-surface-container-lowest p-2.5 rounded-xl border border-outline-variant/30">
                      <span className="text-[10px] text-on-surface-variant block font-bold uppercase">Masa Molar IUPAC</span>
                      <span className="font-mono font-extrabold text-primary text-sm">{selectedElemento.masa} g/mol</span>
                    </div>
                    <div className="bg-surface-container-lowest p-2.5 rounded-xl border border-outline-variant/30">
                      <span className="text-[10px] text-on-surface-variant block font-bold uppercase">Registro CAS</span>
                      <span className="font-mono font-bold text-on-surface text-sm">{selectedElemento.cas}</span>
                    </div>
                    <div className="col-span-2 bg-surface-container-lowest p-2.5 rounded-xl border border-outline-variant/30">
                      <span className="text-[10px] text-on-surface-variant block font-bold uppercase">Estados de Oxidación / Valencias</span>
                      <span className="font-mono font-semibold text-on-surface">{selectedElemento.valencias}</span>
                    </div>
                    <div className="col-span-2 bg-surface-container-lowest p-2.5 rounded-xl border border-outline-variant/30">
                      <span className="text-[10px] text-on-surface-variant block font-bold uppercase">Método Analítico Estándar (Matriz Agua)</span>
                      <span className="font-semibold text-secondary">{selectedElemento.metodoAgua}</span>
                    </div>
                    <div className="col-span-2 bg-surface-container-lowest p-2.5 rounded-xl border border-outline-variant/30">
                      <span className="text-[10px] text-on-surface-variant block font-bold uppercase">Criterio Normativo Referencial</span>
                      <span className="font-semibold text-emerald-700">{selectedElemento.limiteRef}</span>
                    </div>
                  </div>
                </div>

                {/* Calculadora Rápida de Peso a Pesar en Balanza Analítica */}
                <div className="bg-surface-container-low border border-outline-variant rounded-2xl p-5 space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-on-surface flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-primary">calculate</span>
                    Calculadora de Preparación de Solución Molar
                  </h4>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-on-surface-variant uppercase block mb-1">PM (g/mol)</label>
                      <input
                        type="number"
                        step="any"
                        value={calcPm}
                        onChange={(e) => setCalcPm(e.target.value)}
                        className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-on-surface-variant uppercase block mb-1">Molaridad (M)</label>
                      <input
                        type="number"
                        step="any"
                        value={calcMolaridad}
                        onChange={(e) => setCalcMolaridad(e.target.value)}
                        className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-on-surface-variant uppercase block mb-1">Volumen (mL)</label>
                      <input
                        type="number"
                        step="any"
                        value={calcVolumenMl}
                        onChange={(e) => setCalcVolumenMl(e.target.value)}
                        className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold"
                      />
                    </div>
                  </div>
                  <div className="bg-primary/10 border border-primary/20 rounded-xl p-3 flex items-center justify-between">
                    <span className="text-xs font-bold text-on-surface">Masa requerida en balanza:</span>
                    <span className="font-mono text-base font-black text-primary">
                      {((Number(calcPm) || 0) * (Number(calcMolaridad) || 0) * ((Number(calcVolumenMl) || 0) / 1000)).toFixed(4)} g
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function EnsayosPage() {
  return (
    <React.Suspense fallback={<div className="p-unit-xl flex justify-center"><span className="material-symbols-outlined text-[48px] text-primary animate-spin">progress_activity</span></div>}>
      <EnsayosContent />
    </React.Suspense>
  )
}
