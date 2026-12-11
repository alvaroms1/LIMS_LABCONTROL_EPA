'use client'

import React, { useState, useEffect, useRef, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { useRoleContext } from '@/contexts/UserRoleContext'
import { 
  getEstacionesYAnalistas, 
  getMuestras, 
  crearMonitoreo, 
  actualizarEstadoMuestra, 
  eliminarMuestra,
  actualizarNombreMuestra,
  actualizarGpsEstacion,
  eliminarMonitoreo,
  getSolicitudesActivas,
  actualizarHoraMuestra
} from './actions'
import LimsCrudModule from '@/components/LimsCrudModule'

interface Estacion {
  id: string
  nombre: string
  codigo_estacion?: string | null
  latitud: number | null
  longitud: number | null
  tipo_matriz: string
}

export type EnvaseConfig = {
  id: string
  cantidad: number
  tipoEnvase: string
  preservacion: string
}

interface Analista {
  id: string
  nombre_completo: string
  rol: string
}

interface Cliente {
  id: string
  nombre_empresa: string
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
  estado: 'ingresada' | 'registrada' | 'en_analisis' | 'completada'
  metricas: Record<string, any>
  id_monitoreo?: string | null
  created_at: string
  estaciones_monitoreo?: Estacion
  usuarios?: Analista
  solicitudes_servicio?: { id: string, radicado: string }
}

const renderEnvases = (metricas: any) => {
  if (!metricas?.envases_requeridos || !Array.isArray(metricas.envases_requeridos)) return 'No especificado'
  return metricas.envases_requeridos.map((e: any) => `${e.cantidad}x ${e.tipoEnvase}`).join(', ')
}

const renderPreservacion = (metricas: any) => {
  if (!metricas?.envases_requeridos || !Array.isArray(metricas.envases_requeridos)) return 'No especificado'
  const preservaciones = new Set(metricas.envases_requeridos.map((e: any) => e.preservacion))
  return Array.from(preservaciones).join(' / ')
}

export default function MuestrasPage() {
  const [muestras, setMuestras] = useState<Muestra[]>([])
  const [estaciones, setEstaciones] = useState<Estacion[]>([])
  const [analistas, setAnalistas] = useState<Analista[]>([])
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Referencias para control de foco y mapa
  const selectEnvaseRef = useRef<HTMLSelectElement>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  const dropdownWrapperRef = useRef<HTMLDivElement>(null)
  const [mapApiLoaded, setMapApiLoaded] = useState(false)
  const [useLeaflet, setUseLeaflet] = useState(true)
  const [leafletLoaded, setLeafletLoaded] = useState(false)

  // Filtros
  const [filtroMatriz, setFiltroMatriz] = useState<string>('TODAS')
  const [filtroEstado, setFiltroEstado] = useState<string>('TODAS')
  const [busqueda, setBusqueda] = useState('')
  const [filtroAnio, setFiltroAnio] = useState<string>('TODOS')
  const [filtroMes, setFiltroMes] = useState<string>('TODOS')
  const [activeMainTab, setActiveMainTab] = useState<'muestras' | 'monitoreos' | 'planificacion' | 'reporte_campo'>('muestras')

  // Resetear filtros al cambiar de tab o desmontar componente
  useEffect(() => {
    setFiltroMatriz('TODAS')
    setFiltroEstado('TODAS')
    setBusqueda('')
    setFiltroAnio('TODOS')
    setFiltroMes('TODOS')
    
    return () => {
      setFiltroMatriz('TODAS')
      setFiltroEstado('TODAS')
      setBusqueda('')
      setFiltroAnio('TODOS')
      setFiltroMes('TODOS')
    }
  }, [activeMainTab])

  // Modal Auditoría de Eliminación
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    type: 'muestra' | 'monitoreo';
    id: string;
    motivo: string;
  }>({ isOpen: false, type: 'muestra', id: '', motivo: '' })

  // Agrupar y filtrar monitoreos
  const monitoreosAgrupados = useMemo(() => {
    const map: Record<string, any> = {}
    muestras.forEach(m => {
      const id = m.id_monitoreo
      if (!id) return
      if (!map[id]) {
        map[id] = {
          id_monitoreo: id,
          fechaRecoleccion: m.fecha_recoleccion,
          tipoMatriz: m.estaciones_monitoreo?.tipo_matriz || 'N/A',
          tipoMonitoreo: m.metricas?._tipoMonitoreo || 'N/A',
          estacionNombre: m.estaciones_monitoreo?.nombre || 'Desconocida',
          totalMuestras: 0,
          hora: m.hora_monitoreo || 'N/A',
          analista: m.usuarios?.nombre_completo || 'N/A',
          muestrasList: []
        }
      }
      map[id].cantidadMuestras++
      map[id].muestrasList.push(m)
    })

    // Calcular si todas las muestras de un monitoreo tienen nombre y GPS definidos
    Object.keys(map).forEach(id => {
      const lote = map[id].muestrasList
      // Para cada muestra, debe tener nombre_muestra y la estación debe tener latitud y longitud
      const listos = lote.every((m: any) => 
        !!m.nombre_muestra && 
        !!m.estaciones_monitoreo?.latitud && 
        !!m.estaciones_monitoreo?.longitud
      )
      map[id].detallesListos = listos
    })
    
    const grouped = Object.values(map)
    return grouped
      .filter(m => {
        const dateObj = new Date(m.fechaRecoleccion)
        const year = dateObj.getFullYear().toString()
        const month = String(dateObj.getMonth() + 1).padStart(2, '0')
        
        const cumpleMatriz = filtroMatriz === 'TODAS' || m.tipoMatriz === filtroMatriz
        const cumpleAnio = filtroAnio === 'TODOS' || year === filtroAnio
        const cumpleMes = filtroMes === 'TODOS' || month === filtroMes
        const cumpleBusqueda = busqueda === '' || 
          m.id_monitoreo.toLowerCase().includes(busqueda.toLowerCase()) ||
          m.estacionNombre.toLowerCase().includes(busqueda.toLowerCase()) ||
          m.analista.toLowerCase().includes(busqueda.toLowerCase())
        
        return cumpleMatriz && cumpleAnio && cumpleMes && cumpleBusqueda
      })
      .sort((a, b) => b.id_monitoreo.localeCompare(a.id_monitoreo))
  }, [muestras, filtroMatriz, busqueda, filtroAnio, filtroMes])

  // Modales y selección
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedMonitoreoCustodia, setSelectedMonitoreoCustodia] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Modales adicionales de edición
  const [nombreModalOpen, setNombreModalOpen] = useState(false)
  const [gpsModalOpen, setGpsModalOpen] = useState(false)
  const [targetMuestra, setTargetMuestra] = useState<Muestra | null>(null)
  const [tempNombre, setTempNombre] = useState('')
  const [tempLat, setTempLat] = useState('')
  const [tempLng, setTempLng] = useState('')

  function handleAbrirModalNombre(muestra: Muestra) {
    setTargetMuestra(muestra)
    setTempNombre(muestra.nombre_muestra || '')
    setNombreModalOpen(true)
  }

  function handleAbrirModalGps(muestra: Muestra) {
    setTargetMuestra(muestra)
    setTempLat(muestra.estaciones_monitoreo?.latitud?.toString() || '')
    setTempLng(muestra.estaciones_monitoreo?.longitud?.toString() || '')
    setGpsModalOpen(true)
  }

  function handleCancelarNombre() {
    if (confirm('¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.')) {
      setNombreModalOpen(false)
      setTargetMuestra(null)
    }
  }

  function handleCancelarGps() {
    if (confirm('¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.')) {
      setGpsModalOpen(false)
      setTargetMuestra(null)
    }
  }

  function handleCancelarMuestra() {
    if (confirm('¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.')) {
      setModalOpen(false)
    }
  }

  async function handleGuardarNombre(e: React.FormEvent) {
    e.preventDefault()
    if (!targetMuestra) return

    if (!confirm('¿Está seguro de que desea guardar la información registrada?')) {
      return
    }

    setIsSubmitting(true)
    try {
      const res = await actualizarNombreMuestra(targetMuestra.id, tempNombre)
      if (res.success) {
        // Verificar si después de esta actualización la muestra tiene tanto Nombre como GPS
        const tieneGps = !!(targetMuestra.estaciones_monitoreo?.latitud && targetMuestra.estaciones_monitoreo?.longitud)
        const tieneNombre = !!tempNombre
        const nuevoEstado = (tieneGps && tieneNombre && targetMuestra.estado === 'ingresada') ? 'registrada' : targetMuestra.estado

        if (nuevoEstado !== targetMuestra.estado) {
          await actualizarEstadoMuestra(targetMuestra.id, nuevoEstado)
        }

        setMuestras(prev => prev.map(m => m.id === targetMuestra.id ? { ...m, nombre_muestra: tempNombre, estado: nuevoEstado } : m))
        setNombreModalOpen(false)
        setTargetMuestra(null)
      } else {
        alert('Error al actualizar nombre: ' + res.error)
      }
    } catch (err: any) {
      alert('Error inesperado: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleGuardarGps(e: React.FormEvent) {
    e.preventDefault()
    if (!targetMuestra || !targetMuestra.estacion_id) return
    const lat = parseFloat(tempLat)
    const lng = parseFloat(tempLng)
    if (isNaN(lat) || isNaN(lng)) return

    if (!confirm('¿Está seguro de que desea guardar la información registrada?')) {
      return
    }

    setIsSubmitting(true)
    try {
      const res = await actualizarGpsEstacion(targetMuestra.estacion_id, lat, lng)
      if (res.success) {
        // Verificar si después de esta actualización la muestra tiene tanto Nombre como GPS
        const tieneGps = !isNaN(lat) && !isNaN(lng)
        const tieneNombre = !!targetMuestra.nombre_muestra
        const nuevoEstado = (tieneGps && tieneNombre && targetMuestra.estado === 'ingresada') ? 'registrada' : targetMuestra.estado

        if (nuevoEstado !== targetMuestra.estado) {
          await actualizarEstadoMuestra(targetMuestra.id, nuevoEstado)
        }

        setMuestras(prev => prev.map(m => {
          if (m.id === targetMuestra.id) {
            return {
              ...m,
              estado: nuevoEstado,
              estaciones_monitoreo: m.estaciones_monitoreo ? {
                ...m.estaciones_monitoreo,
                latitud: lat,
                longitud: lng
              } : undefined
            }
          }
          return m
        }))
        setGpsModalOpen(false)
        setTargetMuestra(null)
        await cargarDatos()
      } else {
        alert('Error al actualizar GPS: ' + res.error)
      }
    } catch (err: any) {
      alert('Error inesperado: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Rol del usuario y navegación
  const { effectiveRole: userRole } = useRoleContext()
  const router = useRouter()

  // Cerrar lista desplegable al hacer clic fuera de ella (Click Outside)
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownWrapperRef.current && !dropdownWrapperRef.current.contains(event.target as Node)) {
        setDropdownEstacionOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  // Cargar Google Maps o detectar fallo de autenticación
  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).gm_authFailure = () => {
        console.warn("Google Maps auth failed on Muestras, switching to Leaflet...");
        setUseLeaflet(true);
      };

      if ((window as any).google?.maps && !useLeaflet) {
        setMapApiLoaded(true)
        return
      }

      if (!useLeaflet) {
        const existingScript = document.getElementById('google-maps-script')
        if (existingScript) {
          existingScript.addEventListener('load', () => setMapApiLoaded(true))
          existingScript.addEventListener('error', () => setUseLeaflet(true))
          return
        }
        const script = document.createElement('script')
        script.id = 'google-maps-script'
        script.src = 'https://maps.googleapis.com/maps/api/js?v=weekly'
        script.async = true
        script.defer = true
        script.onload = () => setMapApiLoaded(true)
        script.onerror = () => setUseLeaflet(true)
        document.head.appendChild(script)
      }
    }
  }, [useLeaflet])

  // Cargar Leaflet JS si se activa el fallback
  useEffect(() => {
    if (useLeaflet && typeof window !== 'undefined') {
      if ((window as any).L) {
        setLeafletLoaded(true);
        return;
      }
      const existingLeafletScript = document.getElementById('leaflet-js-script');
      if (existingLeafletScript) {
        existingLeafletScript.addEventListener('load', () => setLeafletLoaded(true));
        return;
      }
      const script = document.createElement('script');
      script.id = 'leaflet-js-script';
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.async = true;
      script.defer = true;
      script.onload = () => setLeafletLoaded(true);
      document.head.appendChild(script);
    }
  }, [useLeaflet])

  // Renderizar Mapa (Google Maps o Leaflet)
  useEffect(() => {
    if (typeof window === 'undefined' || !mapRef.current) return;

    if (useLeaflet) {
      // --- RENDERIZADO CON LEAFLET ---
      if (!leafletLoaded || !(window as any).L) return;
      const L = (window as any).L;

      // Limpiar contenedor para Leaflet
      const container = mapRef.current;
      container.innerHTML = '';
      const leafletMapDiv = document.createElement('div');
      leafletMapDiv.className = 'w-full h-full';
      container.appendChild(leafletMapDiv);

      const map = L.map(leafletMapDiv, {
        zoomControl: true,
        attributionControl: true
      });

      // OpenStreetMap - Capa 100% libre, gratuita y sin API Key
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
      }).addTo(map);

      const bounds = L.latLngBounds([]);
      let hasCoords = false;

      estaciones.forEach((est) => {
        if (!est.latitud || !est.longitud) return;

        const lat = Number(est.latitud);
        const lng = Number(est.longitud);
        bounds.extend([lat, lng]);
        hasCoords = true;

        const muestrasDeEstacion = muestras.filter(m => m.estacion_id === est.id);
        const tieneMuestrasActivas = muestrasDeEstacion.some(m => m.estado !== 'completada');
        const markerColor = tieneMuestrasActivas ? '#eab308' : '#10b981';

        // Icono circular personalizado con etiqueta de texto abajo
        const customIcon = L.divIcon({
          className: 'custom-leaflet-marker',
          html: `
            <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; transform: translateY(-50%);">
              <div style="background-color: ${markerColor}; width: 14px; height: 14px; border-radius: 50%; border: 2.5px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); transition: transform 0.2s;"></div>
              <div style="background-color: rgba(255, 255, 255, 0.95); border: 1px solid #cbd5e1; border-radius: 4px; padding: 2px 6px; font-size: 10px; font-weight: 700; color: #0f172a; white-space: nowrap; margin-top: 4px; box-shadow: 0 1px 3px rgba(0,0,0,0.15);">
                ${est.nombre}
              </div>
            </div>
          `,
          iconSize: [100, 40],
          iconAnchor: [50, 7]
        });

        const marker = L.marker([lat, lng], { icon: customIcon }).addTo(map);

        const popupContent = `
          <div style="padding: 6px; font-family: system-ui, sans-serif; font-size: 13px; color: #1e293b; max-w: 220px; line-height: 1.4;">
            <h4 style="margin: 0 0 6px 0; font-weight: bold; color: #0284c7; font-size: 14px;">${est.nombre}</h4>
            <p style="margin: 0 0 4px 0;"><strong>Matriz:</strong> ${est.tipo_matriz}</p>
            <p style="margin: 0 0 4px 0;"><strong>Coordenadas:</strong> ${lat.toFixed(4)}, ${lng.toFixed(4)}</p>
            <p style="margin: 0; color: ${tieneMuestrasActivas ? '#d97706' : '#059669'}; font-weight: bold;">
              ${tieneMuestrasActivas ? '⚠️ Muestra Activa' : '✅ Sin Muestras Pendientes'}
            </p>
          </div>
        `;
        marker.bindPopup(popupContent);
      });

      // Encuadrar todas las estaciones o centrar en Cartagena si no hay coordenadas
      if (hasCoords && bounds.isValid()) {
        map.fitBounds(bounds, { padding: [45, 45], maxZoom: 14 });
      } else {
        map.setView([10.3997, -75.5144], 12);
      }

      // Invalidar tamaño para forzar llenado total sin márgenes grises
      setTimeout(() => {
        map.invalidateSize();
      }, 150);

      const resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(container);

      return () => {
        resizeObserver.disconnect();
        map.remove();
      };

    } else {
      // --- RENDERIZADO CON GOOGLE MAPS ---
      if (!mapApiLoaded || !(window as any).google?.maps) return;

      const cartagenaCenter = { lat: 10.3997, lng: -75.5144 }
      const map = new (window as any).google.maps.Map(mapRef.current, {
        center: cartagenaCenter,
        zoom: 12,
        disableDefaultUI: false,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        styles: [
          { elementType: "geometry", stylers: [{ color: "#f5f5f5" }] },
          { elementType: "labels.icon", stylers: [{ visibility: "on" }] },
          { elementType: "labels.text.fill", stylers: [{ color: "#616161" }] },
          { elementType: "labels.text.stroke", stylers: [{ color: "#f5f5f5" }] },
          { featureType: "administrative.land_parcel", elementType: "labels.text.fill", stylers: [{ color: "#bdbdbd" }] },
          { featureType: "poi", elementType: "geometry", stylers: [{ color: "#eeeeee" }] },
          { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#757575" }] },
          { featureType: "road", elementType: "geometry", stylers: [{ color: "#ffffff" }] },
          { featureType: "road.arterial", elementType: "labels.text.fill", stylers: [{ color: "#757575" }] },
          { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#dadada" }] },
          { featureType: "road.highway", elementType: "labels.text.fill", stylers: [{ color: "#616161" }] },
          { featureType: "water", elementType: "geometry", stylers: [{ color: "#e0f2fe" }] },
          { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#0284c7" }] }
        ]
      })

      estaciones.forEach((est) => {
        if (!est.latitud || !est.longitud) return

        const muestrasDeEstacion = muestras.filter(m => m.estacion_id === est.id)
        const tieneMuestrasActivas = muestrasDeEstacion.some(m => m.estado !== 'completada')
        const markerColor = tieneMuestrasActivas ? '#d97706' : '#059669'

        const marker = new (window as any).google.maps.Marker({
          position: { lat: Number(est.latitud), lng: Number(est.longitud) },
          map: map,
          title: est.nombre,
          label: {
            text: est.nombre,
            color: '#1e293b',
            fontWeight: 'bold',
            fontSize: '11px'
          }
        })

        const infoWindow = new (window as any).google.maps.InfoWindow({
          content: `
            <div style="padding: 10px; font-family: system-ui, sans-serif; font-size: 13px; color: #1e293b; max-w: 220px; line-height: 1.4;">
              <h4 style="margin: 0 0 6px 0; font-weight: bold; color: #0284c7; font-size: 14px;">${est.nombre}</h4>
              <p style="margin: 0 0 4px 0;"><strong>Matriz:</strong> ${est.tipo_matriz}</p>
              <p style="margin: 0 0 4px 0;"><strong>Coordenadas:</strong> ${est.latitud.toFixed(4)}, ${est.longitud.toFixed(4)}</p>
              <p style="margin: 0; color: ${markerColor}; font-weight: bold;">
                ${tieneMuestrasActivas ? '⚠️ Muestra Activa' : '✅ Sin Muestras Pendientes'}
              </p>
            </div>
          `
        })

        marker.addListener('click', () => {
          infoWindow.open(map, marker)
        })
      })
    }
  }, [mapApiLoaded, useLeaflet, leafletLoaded, estaciones, muestras])

  // Campos de formulario
  const [formEstacionId, setFormEstacionId] = useState('')
  const [busquedaEstacion, setBusquedaEstacion] = useState('')
  const [dropdownEstacionOpen, setDropdownEstacionOpen] = useState(false)
  const [formAnalistaId, setFormAnalistaId] = useState('')
  const [formResponsableMuestreoId, setFormResponsableMuestreoId] = useState('')
  const [formFechaRecoleccion, setFormFechaRecoleccion] = useState('')
  
  const [printMode, setPrintMode] = useState<'acta' | 'etiquetas'>('acta')

  const [formSolicitudId, setFormSolicitudId] = useState('')
  const [solicitudesActivas, setSolicitudesActivas] = useState<any[]>([])

  const [formCantidadMuestras, setFormCantidadMuestras] = useState(1)
  const [formTipoMatriz, setFormTipoMatriz] = useState('')

  const [formEnvasesConfig, setFormEnvasesConfig] = useState<EnvaseConfig[]>([])
  const [formTempCantidadEnvases, setFormTempCantidadEnvases] = useState(1)
  const [formTempTipoEnvase, setFormTempTipoEnvase] = useState('Vidrio')
  const [formTempPreservacion, setFormTempPreservacion] = useState('Solo refrigerada')

  // Refs para evitar el bug de closure en el onBlur del buscador de estaciones
  const latestEstacionId = useRef(formEstacionId)
  const latestBusqueda = useRef(busquedaEstacion)
  useEffect(() => {
    latestEstacionId.current = formEstacionId
    latestBusqueda.current = busquedaEstacion
  }, [formEstacionId, busquedaEstacion])

  // Carga inicial
  async function cargarDatos() {
    setLoading(true)
    setError(null)
    try {
      const resData = await getEstacionesYAnalistas()
      setEstaciones(resData.estaciones)
      setAnalistas(resData.analistas)
      setClientes(resData.clientes)

      const solics = await getSolicitudesActivas()
      setSolicitudesActivas(solics)

      const resMuestras = await getMuestras()
      setMuestras(resMuestras as Muestra[])

    } catch (err: any) {
      console.error(err)
      setError('Error al conectar con la base de datos de Supabase.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargarDatos()
  }, [])

  function handleAbrirModal() {
    setFormEstacionId('')
    setBusquedaEstacion('')
    setFormAnalistaId('')
    setFormResponsableMuestreoId('')
    setFormFechaRecoleccion('')
    setFormEnvasesConfig([])
    setFormTempCantidadEnvases(1)
    setFormTempTipoEnvase('Vidrio')
    setFormTempPreservacion('Solo refrigerada')
    setFormCantidadMuestras(1)
    setFormTipoMatriz('')
    setFormSolicitudId('')
    setDropdownEstacionOpen(false)
    setModalOpen(true)
  }

  // Guardar nuevo monitoreo
  async function handleGuardarMuestra(e: React.FormEvent) {
    e.preventDefault()

    if (!confirm('¿Está seguro de que desea guardar la información registrada?')) {
      return
    }

    if (!formEstacionId || !formAnalistaId || !formResponsableMuestreoId || !formFechaRecoleccion || !formTipoMatriz || !formSolicitudId) return

    if (!confirm('¿Desea confirmar el registro de este nuevo monitoreo/lote de muestras?')) {
      return
    }

    setIsSubmitting(true)
    try {
      const localDate = new Date(`${formFechaRecoleccion}T00:00:00`)
      const fechaRecoleccionISO = localDate.toISOString()
      
      const solicitudSeleccionada = solicitudesActivas.find(s => s.id === formSolicitudId)
      const tipoMonitoreo = solicitudSeleccionada?.tipo_solicitud || 'Control y Seguimiento EPA'

      const res = await crearMonitoreo({
        estacionNombre: busquedaEstacion,
        estacionId: formEstacionId,
        analistaId: formAnalistaId,
        responsableMuestreoId: formResponsableMuestreoId,
        fechaRecoleccion: fechaRecoleccionISO,
        tipoMonitoreo: tipoMonitoreo,
        cantidadMuestras: formCantidadMuestras,
        tipoMatriz: formTipoMatriz,
        solicitud_servicio_id: formSolicitudId,
        envasesConfig: JSON.stringify(formEnvasesConfig)
      })

      if (res.success) {
        setModalOpen(false)
        setFormEstacionId('')
        setBusquedaEstacion('')
        setFormAnalistaId('')
        setFormResponsableMuestreoId('')
        setFormFechaRecoleccion('')
        setFormEnvasesConfig([])
        setFormTempCantidadEnvases(1)
        setFormTempTipoEnvase('Vidrio')
        setFormTempPreservacion('Solo refrigerada')
        setFormCantidadMuestras(1)
        setFormTipoMatriz('')
        setFormSolicitudId('')
        await cargarDatos()
      } else {
        alert('Error al registrar monitoreo: ' + res.error)
      }
    } catch (err: any) {
      alert('Error inesperado: ' + err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Cambiar estado de análisis
  async function handleCambiarEstado(id: string, nuevoEstado: 'ingresada' | 'registrada' | 'en_analisis' | 'completada') {
    try {
      const res = await actualizarEstadoMuestra(id, nuevoEstado)
      if (res.success) {
        setMuestras(prev => prev.map(m => m.id === id ? { ...m, estado: nuevoEstado } : m))
      } else {
        alert('Error al actualizar el estado: ' + res.error)
      }
    } catch (err: any) {
      alert('Error: ' + err.message)
    }
  }

  // Iniciar flujo de eliminación de muestra
  function handleEliminar(id: string) {
    setDeleteModal({ isOpen: true, type: 'muestra', id, motivo: '' });
  }

  // Iniciar flujo de eliminación de monitoreo
  function handleEliminarMonitoreo(id_monitoreo: string) {
    setDeleteModal({ isOpen: true, type: 'monitoreo', id: id_monitoreo, motivo: '' });
  }

  // Confirmar eliminación con motivo
  async function confirmarEliminacion() {
    if (!deleteModal.motivo.trim()) return;
    setIsSubmitting(true);
    try {
      if (deleteModal.type === 'muestra') {
        const res = await eliminarMuestra(deleteModal.id, deleteModal.motivo);
        if (res.success) {
          setMuestras(prev => prev.filter(m => m.id !== deleteModal.id));
        } else {
          alert('Error al eliminar muestra: ' + res.error);
        }
      } else {
        const res = await eliminarMonitoreo(deleteModal.id, deleteModal.motivo);
        if (res.success) {
          setMuestras(prev => prev.filter(m => m.id_monitoreo !== deleteModal.id));
        } else {
          alert('Error al eliminar monitoreo: ' + res.error);
        }
      }
      setDeleteModal({ isOpen: false, type: 'muestra', id: '', motivo: '' });
    } catch (err: any) {
      alert('Error: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  // Filtrado de muestras
  const muestrasFiltradas = muestras.filter(m => {
    const dateObj = new Date(m.fecha_recoleccion)
    const year = dateObj.getFullYear().toString()
    const month = String(dateObj.getMonth() + 1).padStart(2, '0')
    
    const cumpleMatriz = filtroMatriz === 'TODAS' || m.estaciones_monitoreo?.tipo_matriz === filtroMatriz
    const cumpleEstado = filtroEstado === 'TODAS' || m.estado === filtroEstado
    const cumpleAnio = filtroAnio === 'TODOS' || year === filtroAnio
    const cumpleMes = filtroMes === 'TODOS' || month === filtroMes
    const cumpleBusqueda = busqueda === '' || 
      m.codigo_interno.toLowerCase().includes(busqueda.toLowerCase()) ||
      m.estaciones_monitoreo?.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      m.usuarios?.nombre_completo.toLowerCase().includes(busqueda.toLowerCase())
    
    return cumpleMatriz && cumpleEstado && cumpleAnio && cumpleMes && cumpleBusqueda
  })

  // Imprimir ficha de custodia activa
  const handlePrint = () => {
    const esAdmin = userRole?.toLowerCase() === 'admin'
    if (!esAdmin) {
      const muestrasDelMonitoreo = muestras.filter(m => m.id_monitoreo === selectedMonitoreoCustodia)
      if (muestrasDelMonitoreo.length > 0) {
        const hayMuestrasSinAsignar = muestrasDelMonitoreo.some(m => m.estado === 'ingresada' || m.estado === 'registrada')

        if (hayMuestrasSinAsignar) {
          alert(`Acceso Denegado:\n\nEl monitoreo ${selectedMonitoreoCustodia} contiene muestras sin ensayos asignados.\nDebe asignar ensayos a TODAS las muestras de este monitoreo antes de poder imprimir el Acta de Cadena de Custodia.`)
          return
        }
      }
    }

    if (window.confirm("¿Desea generar e imprimir el Acta de Cadena de Custodia para este Monitoreo?")) {
      setPrintMode('acta');
      setTimeout(() => {
        window.print();
        setSelectedMonitoreoCustodia(null);
      }, 100);
    }
  }

  const handlePrintEtiquetas = () => {
    setPrintMode('etiquetas');
    setTimeout(() => {
      window.print();
      setSelectedMonitoreoCustodia(null);
      setTimeout(() => setPrintMode('acta'), 100);
    }, 100);
  }

  return (
    <>
      {/* VISTA PARA IMPRESIÓN (OCULTA EN PANTALLA) */}
      {selectedMonitoreoCustodia && printMode === 'acta' && (
        <div className="hidden print:block bg-white text-black font-sans w-full mx-auto">
          <style type="text/css" media="print">
            {`
              @page { size: letter portrait; margin: 10mm; }
              body { background: white !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            `}
          </style>

          <div>
            {/* Header formal corporativo */}
            <div className="flex justify-between items-center border-b-[3px] border-emerald-800 pb-3 mb-5">
              <div className="flex items-center gap-4">
                {/* LOGO EPA (Vectorial a color) */}
                <div className="flex-shrink-0">
                  <svg width="60" height="60" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="100" cy="100" r="100" fill="#E6F4EA"/>
                    <path d="M100 20 C144 20, 180 56, 180 100 C180 144, 144 180, 100 180 C56 180, 20 144, 20 100 C20 56, 56 20, 100 20 Z" fill="#34A853"/>
                    <path d="M100 30 C138 30, 170 61, 170 100 C170 139, 138 170, 100 170 C62 170, 30 139, 30 100 C30 61, 62 30, 100 30 Z" fill="#0D652D"/>
                    <path d="M60 100 C60 78, 78 60, 100 60 C110 60, 118 64, 125 70 L110 85 C107 83, 104 82, 100 82 C90 82, 82 90, 82 100 C82 110, 90 118, 100 118 C104 118, 107 117, 110 115 L125 130 C118 136, 110 140, 100 140 C78 140, 60 122, 60 100 Z" fill="#FFFFFF"/>
                  </svg>
                </div>
                <div>
                  <h1 className="text-xl font-black tracking-tight uppercase text-emerald-900 leading-tight">Establecimiento Público Ambiental</h1>
                  <h2 className="text-sm font-bold text-gray-700 uppercase tracking-widest mt-0.5">EPA Cartagena</h2>
                </div>
              </div>
              <div className="text-right flex flex-col items-end">
                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-1">Formato ISO 17025</p>
                <div className="bg-gray-100 border border-gray-300 px-3 py-1 rounded w-48 text-center">
                  <p className="text-[9px] text-gray-500 uppercase tracking-wider">ID Monitoreo</p>
                  <p className="text-lg font-mono font-bold text-gray-900 leading-tight">{selectedMonitoreoCustodia}</p>
                </div>
              </div>
            </div>

            <div className="text-center my-4 bg-gray-50 py-2 border-y border-gray-200">
              <h2 className="text-lg font-black tracking-widest uppercase text-gray-900">Acta de Cadena de Custodia</h2>
              <p className="text-[11px] text-gray-600 font-medium uppercase mt-0.5 tracking-wider">Laboratorio de Monitoreo e Investigación Ambiental</p>
            </div>

            {(() => {
              const muestrasLote = muestras.filter(m => m.id_monitoreo === selectedMonitoreoCustodia);
              const mBase = muestrasLote[0];
              if (!mBase) return null;
              return (
                <>
                  <div className="border border-gray-300 rounded-lg overflow-hidden mb-6">
                    <div className="bg-gray-100 border-b border-gray-300 px-4 py-1.5">
                      <p className="text-xs font-bold uppercase text-gray-700 tracking-wider">1. Información del Monitoreo</p>
                    </div>
                    <div className="grid grid-cols-2 gap-0">
                      <div className="p-3 border-r border-b border-gray-200">
                        <p className="text-[10px] uppercase font-bold text-gray-500 mb-0.5">Punto / Estación de Monitoreo</p>
                        <p className="text-sm font-bold text-gray-900">{mBase.estaciones_monitoreo?.nombre}</p>
                        <p className="text-[10px] text-gray-600 font-mono mt-0.5">GPS: {mBase.estaciones_monitoreo?.latitud}, {mBase.estaciones_monitoreo?.longitud}</p>
                      </div>
                      <div className="p-3 border-b border-gray-200">
                        <p className="text-[10px] uppercase font-bold text-gray-500 mb-0.5">Fecha y Hora de Recolección</p>
                        <p className="text-sm font-bold text-gray-900">
                          {new Date(mBase.fecha_recoleccion).toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' })}
                          {mBase.hora_monitoreo ? ` - ${mBase.hora_monitoreo}` : ''}
                        </p>
                      </div>
                      <div className="p-3 border-r border-gray-200">
                        <p className="text-[10px] uppercase font-bold text-gray-500 mb-0.5">Matriz Ambiental</p>
                        <p className="text-sm font-bold text-gray-900 uppercase">{mBase.estaciones_monitoreo?.tipo_matriz}</p>
                      </div>
                      <div className="p-3">
                        <p className="text-[10px] uppercase font-bold text-gray-500 mb-0.5">Tipo de Monitoreo</p>
                        <p className="text-sm font-bold text-gray-900">{renderEnvases(mBase.metricas)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="mb-6">
                    <div className="flex justify-between items-end mb-2">
                      <p className="text-xs font-bold uppercase text-gray-700 tracking-wider">2. Detalle de Muestras ({muestrasLote.length})</p>
                    </div>
                    <table className="w-full text-left border-collapse border border-gray-400 text-[11px]">
                      <thead>
                        <tr className="bg-gray-100 border-b-2 border-gray-400">
                          <th className="border border-gray-300 px-3 py-1.5 font-bold uppercase text-gray-800 w-1/4">Código Interno</th>
                          <th className="border border-gray-300 px-3 py-1.5 font-bold uppercase text-gray-800 w-1/2">Etiqueta / Descripción de la Muestra</th>
                          <th className="border border-gray-300 px-3 py-1.5 font-bold uppercase text-gray-800 w-1/4">Tipo de Envase / Volumen</th>
                        </tr>
                      </thead>
                      <tbody>
                        {muestrasLote.map((muestra, i) => (
                          <tr key={muestra.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                            <td className="border border-gray-300 px-3 py-1.5 font-mono font-bold text-gray-900">{muestra.codigo_interno}</td>
                            <td className="border border-gray-300 px-3 py-1.5 text-gray-800">{muestra.nombre_muestra || 'N/A'}</td>
                            <td className="border border-gray-300 px-3 py-1.5 text-gray-600 text-[10px]">{renderEnvases(muestra.metricas)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="border border-gray-300 rounded-lg overflow-hidden mb-8">
                    <div className="bg-gray-100 border-b border-gray-300 px-4 py-1.5">
                      <p className="text-xs font-bold uppercase text-gray-700 tracking-wider">3. Observaciones Adicionales</p>
                    </div>
                    <div className="p-4 bg-white">
                      <div className="border-b border-gray-300 w-full h-5"></div>
                      <div className="border-b border-gray-300 w-full h-6"></div>
                    </div>
                  </div>

                  {/* Firmas formales alineadas horizontalmente */}
                  <div>
                    <p className="text-xs font-bold uppercase text-gray-700 tracking-wider mb-6">4. Legalización de la Cadena de Custodia</p>
                    <div className="grid grid-cols-3 gap-6">
                      <div className="text-center">
                        <div className="border-b border-gray-800 w-full mb-1 h-12"></div>
                        <p className="font-bold text-[11px] text-gray-900 truncate">{mBase.usuarios?.nombre_completo || 'Técnico de Muestreo'}</p>
                        <p className="text-[10px] text-gray-600 uppercase font-medium truncate">{(mBase.usuarios?.rol || 'Analista').toUpperCase()}</p>
                        <p className="text-[9px] text-gray-500 mt-1 uppercase">Entregado por (Firma)</p>
                      </div>
                      <div className="text-center">
                        <div className="border-b border-gray-800 w-full mb-1 h-12"></div>
                        <p className="font-bold text-[11px] text-gray-900">&nbsp;</p>
                        <p className="text-[10px] text-gray-600 uppercase font-medium">Recepción Laboratorio</p>
                        <p className="text-[9px] text-gray-500 mt-1 uppercase">Recibido por (Firma / Sello)</p>
                      </div>
                      <div className="text-center">
                        <div className="border-b border-gray-800 w-full mb-1 h-12"></div>
                        <p className="font-bold text-[11px] text-gray-900">&nbsp;</p>
                        <p className="text-[10px] text-gray-600 uppercase font-medium">Dirección Técnica</p>
                        <p className="text-[9px] text-gray-500 mt-1 uppercase">Aprobado por (Firma)</p>
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}

            <div className="mt-8 pt-4 border-t border-gray-300 text-center flex justify-between items-center">
              <p className="text-[8px] text-gray-500 uppercase tracking-widest font-mono">LIMS Control-Lab EPActg</p>
              <p className="text-[8px] text-gray-500 font-medium">Impreso: {new Date().toLocaleString('es-CO')} | Documento válido para auditoría</p>
            </div>
          </div>
        </div>
      )}

      {/* VISTA PRINCIPAL PARA PANTALLA */}
      <div className="print:hidden flex flex-col gap-unit-lg">
        {/* Cabecera y Título */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-unit-md border-b border-outline-variant pb-unit-md">
          <div>
            <h1 className="text-headline-md font-bold text-on-surface">Custodia de Muestras</h1>
            <p className="text-body-sm text-on-surface-variant">Monitoreo ambiental georreferenciado y actas de trazabilidad oficial</p>
          </div>
          <div className="flex items-center gap-unit-sm self-stretch sm:self-auto">
            <span className="bg-primary-container/10 border border-primary-container/30 text-primary text-[11px] font-bold px-3 py-1.5 rounded-full uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span> Servidor Conectado
            </span>
            <button 
              onClick={handleAbrirModal}
              className="flex-grow sm:flex-grow-0 flex items-center justify-center gap-2 bg-primary hover:bg-primary-container text-on-primary font-bold px-5 py-2.5 rounded-xl cursor-pointer shadow-md hover:shadow-lg active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined font-bold">add</span>
              Crear Monitoreo
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-status-error/10 border border-status-error/30 text-status-error p-unit-md rounded-xl font-medium">
            {error}
          </div>
        )}

        {/* Bento Grid del Mapa y Resumen */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-unit-lg items-stretch">
          {/* Mapa Georreferenciado Estilizado SVG */}
          <div className="lg:col-span-2 bg-surface-container-lowest rounded-2xl border border-outline-variant overflow-hidden shadow-sm flex flex-col h-full">
            <div className="p-unit-md flex justify-between items-center border-b border-outline-variant bg-surface-container-low/50 backdrop-blur-md shrink-0">
              <div>
                <h3 className="font-bold text-on-surface">Estaciones Georreferenciadas</h3>
              </div>
              <div className="flex items-center gap-4 text-xs font-bold text-on-surface-variant">
                <span className="bg-primary/5 border border-primary/20 rounded-lg px-2.5 py-1 flex items-center gap-1.5 shadow-sm">
                  Total Muestras: <span className="text-primary font-mono text-sm">{muestras.length}</span>
                </span>
                <span className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg px-2.5 py-1 flex items-center gap-1.5 shadow-sm">
                  Total Estaciones: <span className="text-emerald-700 font-mono text-sm">{estaciones.length}</span>
                </span>
              </div>
            </div>

            {/* VISOR DE MAPA */}
            <div className="relative w-full flex-1 flex-grow min-h-[380px] overflow-hidden bg-surface-container-high/40 rounded-b-2xl">
              <div 
                ref={mapRef} 
                className="w-full h-full border-t border-outline-variant/60 relative z-10 [&_.leaflet-pane]:z-[10] [&_.leaflet-control-container]:z-[20]"
                style={{ touchAction: 'auto', cursor: 'grab' }}
              />
            </div>
          </div>

          {/* Tarjeta de Métricas Rápidas */}
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-unit-lg shadow-sm flex flex-col justify-between gap-unit-md">
            <h3 className="font-bold text-on-surface text-headline-sm border-b border-outline-variant pb-unit-sm">Resumen de Custodia</h3>
            
            <div className="flex-grow flex flex-col justify-center gap-unit-lg">
              <div className="flex items-center gap-unit-md justify-between bg-surface-container-low p-unit-md rounded-2xl border border-outline-variant/40">
                <div className="flex items-center gap-unit-sm">
                  <div className="p-2 bg-purple-500/10 text-purple-500 rounded-xl">
                    <span className="material-symbols-outlined" style={{fontVariationSettings: "'FILL' 0, 'wght' 600, 'GRAD' 0, 'opsz' 24"}}>inventory_2</span>
                  </div>
                  <span className="font-medium text-on-surface">Ingresadas</span>
                </div>
                <span className="text-headline-md font-bold text-on-surface font-mono">{muestras.filter(m => m.estado === 'ingresada').length}</span>
              </div>

              <div className="flex items-center gap-unit-md justify-between bg-surface-container-low p-unit-md rounded-2xl border border-outline-variant/40">
                <div className="flex items-center gap-unit-sm">
                  <div className="p-2 bg-blue-500/10 text-blue-500 rounded-xl">
                    <span className="material-symbols-outlined" style={{fontVariationSettings: "'FILL' 0, 'wght' 600, 'GRAD' 0, 'opsz' 24"}}>science</span>
                  </div>
                  <span className="font-medium text-on-surface">Registradas</span>
                </div>
                <span className="text-headline-md font-bold text-on-surface font-mono">{muestras.filter(m => m.estado === 'registrada').length}</span>
              </div>

              <div className="flex items-center gap-unit-md justify-between bg-surface-container-low p-unit-md rounded-2xl border border-outline-variant/40">
                <div className="flex items-center gap-unit-sm">
                  <div className="p-2 bg-amber-500/10 text-amber-500 rounded-xl">
                    <span className="material-symbols-outlined animate-spin" style={{animationDuration: '6s', fontVariationSettings: "'FILL' 0, 'wght' 600, 'GRAD' 0, 'opsz' 24"}}>clock_loader_60</span>
                  </div>
                  <span className="font-medium text-on-surface">En Análisis</span>
                </div>
                <span className="text-headline-md font-bold text-on-surface font-mono">{muestras.filter(m => m.estado === 'en_analisis').length}</span>
              </div>

              <div className="flex items-center gap-unit-md justify-between bg-surface-container-low p-unit-md rounded-2xl border border-outline-variant/40">
                <div className="flex items-center gap-unit-sm">
                  <div className="p-2 bg-emerald-500/10 text-emerald-500 rounded-xl">
                    <span className="material-symbols-outlined" style={{fontVariationSettings: "'FILL' 1, 'wght' 600, 'GRAD' 0, 'opsz' 24"}}>check_circle</span>
                  </div>
                  <span className="font-medium text-on-surface">Completadas</span>
                </div>
                <span className="text-headline-md font-bold text-on-surface font-mono">{muestras.filter(m => m.estado === 'completada').length}</span>
              </div>
            </div>

            <p className="text-[11px] text-on-surface-variant text-center mt-2">Cumpliendo con los estándares de control y trazabilidad de muestras.</p>
          </div>
        </section>

        {/* Panel de Filtros y Búsqueda */}
        <section className="bg-surface-container-lowest/80 backdrop-blur-md rounded-2xl border border-outline-variant/30 p-unit-md shadow-sm flex flex-col xl:flex-row flex-wrap gap-unit-md items-center">
          {/* Buscar por Código o Estación */}
          <div className="relative flex items-center flex-grow min-w-[250px] w-full xl:w-auto">
            <span className="material-symbols-outlined absolute left-3 text-on-surface-variant pointer-events-none">search</span>
            <input 
              type="text" 
              placeholder="Buscar por código, estación o analista..." 
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full bg-surface-container-low/50 border border-outline-variant rounded-xl pl-10 pr-4 py-2.5 text-body-sm outline-none focus:ring-2 focus:ring-primary focus:bg-white transition-all"
            />
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap xl:flex-nowrap gap-unit-md w-full xl:w-auto flex-grow">
            {/* Filtro Año */}
            <div className="relative flex-1 min-w-[120px]">
              <select 
                value={filtroAnio}
                onChange={(e) => {
                  setFiltroAnio(e.target.value)
                  if (e.target.value === 'TODOS') setFiltroMes('TODOS')
                }}
                className="w-full bg-surface-container-low/50 border border-outline-variant rounded-xl px-4 py-2.5 text-body-sm outline-none focus:ring-2 focus:ring-primary focus:bg-white transition-all appearance-none cursor-pointer"
              >
                <option value="TODOS">Año: Todos</option>
                {Array.from({ length: 5 }).map((_, i) => {
                  const year = new Date().getFullYear() - i + 1;
                  return <option key={year} value={year.toString()}>{year}</option>
                })}
              </select>
              <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">arrow_drop_down</span>
            </div>

            {/* Filtro Mes */}
            <div className="relative flex-1 min-w-[120px]">
              <select 
                value={filtroMes}
                onChange={(e) => setFiltroMes(e.target.value)}
                disabled={filtroAnio === 'TODOS'}
                className="w-full bg-surface-container-low/50 border border-outline-variant rounded-xl px-4 py-2.5 text-body-sm outline-none focus:ring-2 focus:ring-primary focus:bg-white transition-all appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="TODOS">Mes: Todos</option>
                <option value="01">Enero</option>
                <option value="02">Febrero</option>
                <option value="03">Marzo</option>
                <option value="04">Abril</option>
                <option value="05">Mayo</option>
                <option value="06">Junio</option>
                <option value="07">Julio</option>
                <option value="08">Agosto</option>
                <option value="09">Septiembre</option>
                <option value="10">Octubre</option>
                <option value="11">Noviembre</option>
                <option value="12">Diciembre</option>
              </select>
              <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">arrow_drop_down</span>
            </div>

            {/* Filtro por Matriz */}
            <div className="relative flex-1 min-w-[160px]">
              <select 
                value={filtroMatriz}
                onChange={(e) => setFiltroMatriz(e.target.value)}
                className="w-full bg-surface-container-low/50 border border-outline-variant rounded-xl px-4 py-2.5 text-body-sm outline-none focus:ring-2 focus:ring-primary focus:bg-white transition-all appearance-none cursor-pointer"
              >
                <option value="TODAS">Matrices: Todas</option>
                <option value="Agua Superficial">Agua Superficial</option>
                <option value="Agua Industrial">Agua Industrial</option>
                <option value="Vertimiento">Vertimiento</option>
                <option value="Agua Potable">Agua Potable</option>
                <option value="Lodo">Lodo</option>
                <option value="Alimento / Fruta">Alimento / Fruta</option>
              </select>
              <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">arrow_drop_down</span>
            </div>

            {/* Filtro por Estado (Solo para Muestras Individuales) */}
            {activeMainTab === 'muestras' && (
              <div className="relative flex-1 min-w-[160px]">
                <select 
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                  className="w-full bg-surface-container-low/50 border border-outline-variant rounded-xl px-4 py-2.5 text-body-sm outline-none focus:ring-2 focus:ring-primary focus:bg-white transition-all appearance-none cursor-pointer"
                >
                  <option value="TODAS">Estados: Todos</option>
                  <option value="ingresada">Ingresada</option>
                  <option value="registrada">Registrada</option>
                  <option value="en_analisis">En Análisis</option>
                  <option value="completada">Completada</option>
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">arrow_drop_down</span>
              </div>
            )}
          </div>
        </section>

        {/* Pestañas Principales */}
        <div className="flex flex-wrap border-b border-outline-variant gap-4 px-2">
          <button
            onClick={() => setActiveMainTab('muestras')}
            className={`pb-3 font-bold transition-all relative flex items-center gap-1.5 cursor-pointer ${activeMainTab === 'muestras' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            <span className="material-symbols-outlined text-[18px]">inventory_2</span>
            Historial de Muestras
            {activeMainTab === 'muestras' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full" />}
          </button>
          <button
            onClick={() => setActiveMainTab('monitoreos')}
            className={`pb-3 font-bold transition-all relative flex items-center gap-1.5 cursor-pointer ${activeMainTab === 'monitoreos' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            <span className="material-symbols-outlined text-[18px]">water_drop</span>
            Historial de Monitoreos
            {activeMainTab === 'monitoreos' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full" />}
          </button>
          <button
            onClick={() => setActiveMainTab('planificacion')}
            className={`pb-3 font-bold transition-all relative flex items-center gap-1.5 cursor-pointer ${activeMainTab === 'planificacion' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            <span className="material-symbols-outlined text-[18px]">event_available</span>
            Planificación, Orden Monitoreo y Aprobaciones
            {activeMainTab === 'planificacion' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full" />}
          </button>
          <button
            onClick={() => setActiveMainTab('reporte_campo')}
            className={`pb-3 font-bold transition-all relative flex items-center gap-1.5 cursor-pointer ${activeMainTab === 'reporte_campo' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            <span className="material-symbols-outlined text-[18px]">assignment_ind</span>
            Edición y Consulta Reporte de Campo In-Situ
            {activeMainTab === 'reporte_campo' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full" />}
          </button>
        </div>

        {/* Tabla Principal de Custodia */}
        {activeMainTab === 'muestras' && (
        <section className="bg-surface-container-lowest/80 backdrop-blur-md rounded-2xl border border-outline-variant/30 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-unit-xl flex flex-col items-center justify-center gap-unit-md">
              <span className="material-symbols-outlined text-[48px] text-primary animate-spin">progress_activity</span>
              <p className="text-on-surface-variant font-medium">Cargando custodia de muestras de Supabase...</p>
            </div>
          ) : muestrasFiltradas.length === 0 ? (
            <div className="p-unit-xl text-center flex flex-col items-center justify-center gap-unit-sm">
              <span className="material-symbols-outlined text-[64px] text-outline-variant">folder_open</span>
              <h3 className="font-bold text-on-surface text-headline-sm">No se encontraron muestras</h3>
              <p className="text-on-surface-variant text-body-md max-w-md">No hay muestras registradas que coincidan con los filtros de búsqueda establecidos. Registre una nueva en el botón "Crear Muestra".</p>
            </div>
          ) : (
            <div className="overflow-x-auto w-full scrollbar-thin">
              <table className="w-full min-w-[1100px] text-left border-collapse">
                <thead className="bg-surface-container-low">
                  <tr className="border-b border-outline-variant">
                    <th className="px-4 py-3 font-bold text-xs text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Código Interno</th>
                    <th className="px-4 py-3 font-bold text-xs text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Nombre de la Muestra</th>
                    <th className="px-4 py-3 font-bold text-xs text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Estación</th>
                    <th className="px-4 py-3 font-bold text-xs text-on-surface-variant uppercase tracking-wider whitespace-nowrap">ID Monitoreo</th>
                    <th className="px-4 py-3 font-bold text-xs text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Matriz</th>
                    <th className="px-4 py-3 font-bold text-xs text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Fecha Recolección</th>
                    <th className="px-4 py-3 font-bold text-xs text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Responsable</th>
                    <th className="px-4 py-3 font-bold text-xs text-on-surface-variant uppercase tracking-wider text-center whitespace-nowrap">Estado</th>
                    <th className="px-4 py-3 font-bold text-xs text-on-surface-variant uppercase tracking-wider text-right whitespace-nowrap w-[280px] min-w-[280px]">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant text-sm">
                  {muestrasFiltradas.map((muestra) => (
                    <tr 
                      key={muestra.id} 
                      className={`hover:bg-surface-container/60 transition-colors ${
                        selectedMonitoreoCustodia === muestra.id_monitoreo ? 'bg-primary/5 hover:bg-primary/10' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-bold font-mono text-primary text-sm whitespace-nowrap flex items-center gap-1.5">
                        {(() => {
                          const lote = muestras.filter(m => m.id_monitoreo === muestra.id_monitoreo)
                          const listos = lote.length > 0 && lote.every(m => 
                            !!m.nombre_muestra && 
                            !!m.estaciones_monitoreo?.latitud && 
                            !!m.estaciones_monitoreo?.longitud
                          )
                          const esAutorizado = ['admin', 'director', 'coordinador'].includes(userRole.toLowerCase())
                          const deshabilitado = !esAutorizado

                          return (
                            <button
                              onClick={() => {
                                if (deshabilitado || !muestra.id_monitoreo) return
                                setSelectedMonitoreoCustodia(muestra.id_monitoreo)
                              }}
                              disabled={deshabilitado}
                              className={`p-1 rounded-lg transition-colors border border-transparent ${
                                deshabilitado 
                                  ? 'text-outline-variant opacity-40 cursor-not-allowed' 
                                  : 'text-on-surface-variant hover:bg-surface-container-high hover:text-primary hover:border-outline-variant/30 cursor-pointer'
                              }`}
                              title={deshabilitado ? "Acceso Restringido: Se requiere rol de Coordinador, Director o Admin" : "Ver Cadena de Custodia del Monitoreo"}
                            >
                              <span className="material-symbols-outlined text-[16px]">description</span>
                            </button>
                          )
                        })()}
                        {muestra.codigo_interno}
                      </td>
                      <td className="px-4 py-3 font-medium text-on-surface text-sm max-w-[160px] truncate whitespace-nowrap" title={muestra.nombre_muestra || 'Sin Nombre'}>
                        {muestra.nombre_muestra || (
                          <span className="text-on-surface-variant italic text-xs">Sin Nombre</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-on-surface text-sm max-w-[160px] truncate whitespace-nowrap" title={muestra.estaciones_monitoreo?.nombre}>
                        {muestra.estaciones_monitoreo?.nombre}
                      </td>
                      <td className="px-4 py-3 font-bold font-mono text-primary text-xs whitespace-nowrap">
                        {muestra.id_monitoreo}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`inline-flex px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          muestra.estaciones_monitoreo?.tipo_matriz === 'AIRE' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          muestra.estaciones_monitoreo?.tipo_matriz === 'SUELO' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          'bg-blue-50 text-blue-700 border-blue-200'
                        }`}>
                          {muestra.estaciones_monitoreo?.tipo_matriz}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-on-surface-variant text-xs whitespace-nowrap">
                        {new Date(muestra.fecha_recoleccion).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}
                        {muestra.hora_monitoreo ? ` a las ${muestra.hora_monitoreo}` : ''}
                      </td>
                      <td className="px-4 py-3 text-on-surface text-sm whitespace-nowrap" title={muestra.usuarios?.nombre_completo}>
                        {muestra.usuarios?.nombre_completo}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase ${
                          muestra.estado === 'completada' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                          muestra.estado === 'en_analisis' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                          muestra.estado === 'registrada' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                          'bg-purple-50 text-purple-700 border border-purple-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            muestra.estado === 'completada' ? 'bg-emerald-500' :
                            muestra.estado === 'en_analisis' ? 'bg-amber-500 animate-pulse' :
                            muestra.estado === 'registrada' ? 'bg-blue-500' :
                            'bg-purple-500'
                          }`}></span>
                          {muestra.estado === 'en_analisis' ? 'En Análisis' : muestra.estado}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right w-[280px] min-w-[280px] whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2.5">
                          {/* Botón Agregar Nombre */}
                          <button 
                            onClick={() => handleAbrirModalNombre(muestra)}
                            title="Agregar Nombre"
                            className="px-2.5 py-1.5 text-xs font-bold text-primary hover:bg-primary/5 rounded-lg border border-primary/20 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 shadow-sm"
                          >
                            <span className="material-symbols-outlined text-sm">edit_note</span>
                            Nombre
                            {muestra.nombre_muestra ? (
                              <span className="material-symbols-outlined text-emerald-600 text-sm font-bold" style={{fontVariationSettings: "'FILL' 1, 'wght' 700"}}>check_circle</span>
                            ) : (
                              <span className="material-symbols-outlined text-red-600 text-sm font-bold" style={{fontVariationSettings: "'FILL' 1, 'wght' 700", color: '#ef4444'}}>close</span>
                            )}
                          </button>

                          {/* Botón Agregar GPS */}
                          <button 
                            onClick={() => handleAbrirModalGps(muestra)}
                            title="Agregar GPS"
                            className="px-2.5 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-50 rounded-lg border border-amber-200 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 shadow-sm"
                          >
                            <span className="material-symbols-outlined text-sm">pin_drop</span>
                            GPS
                            {muestra.estaciones_monitoreo?.latitud && muestra.estaciones_monitoreo?.longitud ? (
                              <span className="material-symbols-outlined text-emerald-600 text-sm font-bold" style={{fontVariationSettings: "'FILL' 1, 'wght 700"}}>check_circle</span>
                            ) : (
                              <span className="material-symbols-outlined text-red-600 text-sm font-bold" style={{fontVariationSettings: "'FILL' 1, 'wght 700", color: '#ef4444'}}>close</span>
                            )}
                          </button>

                          {/* Botón Eliminar Muestra (solo Administrador y Director) */}
                          {(userRole.toLowerCase() === 'admin' || userRole.toLowerCase() === 'director') && (
                            <button 
                              onClick={() => handleEliminar(muestra.id)}
                              title="Eliminar Muestra"
                              className="px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 rounded-lg border border-red-200 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 shadow-sm"
                            >
                              <span className="material-symbols-outlined text-sm font-bold text-red-600">close</span>
                              Eliminar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        )}

        {/* Tabla de Monitoreos */}
        {activeMainTab === 'monitoreos' && (
        <section className="bg-surface-container-lowest/80 backdrop-blur-md rounded-2xl border border-outline-variant/30 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-unit-xl flex flex-col items-center justify-center gap-unit-md">
              <span className="material-symbols-outlined text-[48px] text-primary animate-spin">progress_activity</span>
              <p className="text-on-surface-variant font-medium">Cargando monitoreos...</p>
            </div>
          ) : monitoreosAgrupados.length === 0 ? (
            <div className="p-unit-xl text-center flex flex-col items-center justify-center gap-unit-sm">
              <span className="material-symbols-outlined text-[64px] text-outline-variant">folder_open</span>
              <h3 className="font-bold text-on-surface text-headline-sm">No hay monitoreos registrados</h3>
              <p className="text-on-surface-variant text-body-md max-w-md">No se encontraron grupos de monitoreos. Registre una nueva muestra para empezar.</p>
            </div>
          ) : (
            <div className="overflow-x-auto w-full scrollbar-thin">
              <table className="w-full min-w-[1250px] text-left border-collapse">
                <thead className="bg-surface-container-low">
                  <tr className="border-b border-outline-variant">
                    <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider whitespace-nowrap">ID Monitoreo</th>
                    <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Tipo</th>
                    <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Estación</th>
                    <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Matriz</th>
                    <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Muestras</th>
                    <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider whitespace-nowrap">Recolector</th>
                    <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider text-right whitespace-nowrap">Acciones</th>
                  </tr>
                </thead>
                <tbody className="text-body-sm text-on-surface divide-y divide-outline-variant/20">
                  {monitoreosAgrupados.map(m => (
                    <tr key={m.id_monitoreo} className="hover:bg-surface-container-lowest/50 transition-colors group">
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span className="font-mono font-bold text-primary">{m.id_monitoreo}</span>
                        <div className="text-[11px] text-on-surface-variant flex items-center gap-1 mt-1">
                          <span className="material-symbols-outlined text-[12px]">calendar_today</span>
                          {new Date(m.fechaRecoleccion).toLocaleDateString()} a las {m.hora}
                        </div>
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span className="bg-surface-container-high text-on-surface px-2.5 py-1 rounded-md text-xs font-bold border border-outline-variant">
                          {m.tipoMonitoreo}
                        </span>
                      </td>
                      <td className="py-4 px-5 font-bold text-on-surface">{m.estacionNombre}</td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span className="bg-surface-container text-on-surface px-2.5 py-1 rounded-md text-xs font-bold border border-outline-variant">
                          {m.tipoMatriz}
                        </span>
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono text-on-surface-variant">
                          <span className="material-symbols-outlined text-[16px]">science</span>
                          {m.cantidadMuestras} tomadas
                        </div>
                      </td>
                      <td className="py-4 px-5 text-on-surface-variant whitespace-nowrap">{m.analista}</td>
                      <td className="py-4 px-5 text-right whitespace-nowrap space-x-2">
                        {(() => {
                          const esAdminODirector = userRole.toLowerCase() === 'admin' || userRole.toLowerCase() === 'director'
                          if (!esAdminODirector) return null
                          return (
                            <>
                              <button 
                                onClick={() => setSelectedMonitoreoCustodia(m.id_monitoreo)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold transition-all shadow-sm bg-surface-container-high text-on-surface hover:bg-surface-container-highest border border-outline-variant cursor-pointer"
                                title="Ver Cadena de Custodia"
                              >
                                <span className="material-symbols-outlined text-[18px]">article</span>
                                Custodia
                              </button>
                              <button 
                                onClick={() => handleEliminarMonitoreo(m.id_monitoreo)}
                                className="inline-flex items-center gap-1 bg-error/10 text-error hover:bg-error hover:text-on-error border border-error/20 hover:border-error px-3 py-1.5 rounded-lg text-sm font-bold transition-all shadow-sm"
                                title="Eliminar monitoreo completo"
                              >
                                <span className="material-symbols-outlined text-[18px]">delete</span>
                              </button>
                            </>
                          )
                        })()}
                        <button 
                          onClick={() => router.push(`/ensayos?monitoreo=${m.id_monitoreo}&tab=resultados`)}
                          className="inline-flex items-center gap-1.5 bg-primary/10 text-primary hover:bg-primary hover:text-on-primary border border-primary/20 hover:border-primary px-3 py-1.5 rounded-lg text-sm font-bold transition-all shadow-sm"
                        >
                          <span className="material-symbols-outlined text-[18px]">biotech</span>
                          Ver / Reportar Resultados
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        )}

        {activeMainTab === 'planificacion' && (
          <LimsCrudModule
            collectionName="operaciones_planes"
            title="Planificación Monitoreo, Consulta Orden Monitoreo, Aprobar Ingreso Cotización y Aprobar Ingreso Plan"
            subtitle="Programación de campañas hidrobiológicas y fisicoquímicas, logística de vehículos/lanchas y aprobación operativa"
            isoClause="ISO/IEC 17025:2017 Numeral 7.3 (Muestreo)"
            createButtonLabel="Nuevo Plan / Orden de Monitoreo"
            fields={[
              { name: 'codigo', label: 'Código Plan / Orden', required: true, placeholder: 'Ej. PLN-2026-08' },
              { name: 'nombre_campana', label: 'Nombre de Campaña / Proyecto', required: true, placeholder: 'Ej. Campaña Trimestral Calidad Río Cauca - Tramo Sur' },
              { name: 'cuerpo_agua', label: 'Cuerpo de Agua / Zona de Estudio', required: true, placeholder: 'Ej. Río Cauca (Juanchito - La Balsa)' },
              { name: 'estaciones_programadas', label: 'Nro. Estaciones Programadas', type: 'number', required: true, placeholder: 'Ej. 6' },
              { name: 'fecha_programada', label: 'Fecha Programada de Salida', type: 'date', required: true },
              { name: 'vehiculo_asignado', label: 'Vehículo / Embarcación Asignada', required: true, placeholder: 'Ej. Camioneta 4x4 LIMS-01 + Bote Motor' },
              { name: 'lider_campo', label: 'Líder de Muestreo Asignado', required: true, placeholder: 'Ej. Ing. Sebastián Morales' },
              { name: 'norma_objetivo', label: 'Norma Objetivo / Cotización Asociada', required: true, placeholder: 'Ej. Decreto 1076 de 2015 / COT-2026-0142' },
              { name: 'estado', label: 'Estado de Aprobación / Ejecución', type: 'select', required: true, options: ['Cotización Aprobada', 'Plan Aprobado', 'Programado', 'En Ejecución', 'Completado'] },
            ]}
            columns={[
              { key: 'codigo', label: 'Orden / Plan' },
              { key: 'nombre_campana', label: 'Campaña de Monitoreo' },
              { key: 'cuerpo_agua', label: 'Cuerpo de Agua' },
              { key: 'estaciones_programadas', label: 'Estaciones' },
              { key: 'fecha_programada', label: 'F. Programada' },
              { key: 'vehiculo_asignado', label: 'Logística' },
              { key: 'lider_campo', label: 'Líder de Campo' },
              { key: 'norma_objetivo', label: 'Norma / Cotización' },
            ]}
          />
        )}

        {activeMainTab === 'reporte_campo' && (
          <LimsCrudModule
            collectionName="operaciones_reportes_campo"
            title="Edición Reporte de Campo y Consulta Reporte Campo In-Situ"
            subtitle="Bitácora de mediciones multiparamétricas en sitio (pH, Temperatura, OD, Conductividad) y condiciones ambientales"
            isoClause="ISO/IEC 17025:2017 Numeral 7.3.3 & 7.5"
            createButtonLabel="Nuevo Reporte In-Situ"
            fields={[
              { name: 'codigo', label: 'Código Reporte Campo', required: true, placeholder: 'Ej. RCAM-2026-041' },
              { name: 'plan_asociado', label: 'Plan / Orden Asociada', required: true, placeholder: 'Ej. PLN-2026-08' },
              { name: 'estacion', label: 'Estación de Muestreo', required: true, placeholder: 'Ej. EST-L1-1226-001: Estación Bocana' },
              { name: 'fecha_hora_toma', label: 'Fecha y Hora de Toma', required: true, placeholder: 'Ej. 2026-03-19 08:35' },
              { name: 'condicion_climatica', label: 'Condición Climática', type: 'select', required: true, options: ['Soleado / Despejado', 'Parcialmente Nublado', 'Nublado', 'Lluvia Ligera', 'Tormenta / Creciente'] },
              { name: 'ph_insitu', label: 'pH In-Situ (Unid. pH)', required: true, placeholder: 'Ej. 7.34' },
              { name: 'temperatura_agua_c', label: 'Temp. Agua (°C)', required: true, placeholder: 'Ej. 24.8 °C' },
              { name: 'oxigeno_disuelto_mgl', label: 'Oxígeno Disuelto (mg/L O2)', required: true, placeholder: 'Ej. 6.42 mg/L' },
              { name: 'conductividad_uscm', label: 'Conductividad (µS/cm)', required: true, placeholder: 'Ej. 185.4 µS/cm' },
              { name: 'responsable_toma', label: 'Profesional de Toma', required: true, placeholder: 'Ej. Téc. Jhon Jairo Gómez' },
              { name: 'estado', label: 'Estado del Reporte', type: 'select', required: true, options: ['Validado Campo', 'En Revisión Coordinación', 'Corregido / Enmendado'] },
              { name: 'observaciones_campo', label: 'Observaciones de Campo y Verificación de Sonda', type: 'textarea', required: true, fullWidth: true, placeholder: 'Ej. Agua ligeramente turbia, sin olor aparente, caudal medio...' },
            ]}
            columns={[
              { key: 'codigo', label: 'Código' },
              { key: 'plan_asociado', label: 'Plan' },
              { key: 'estacion', label: 'Estación' },
              { key: 'fecha_hora_toma', label: 'Fecha/Hora' },
              { key: 'ph_insitu', label: 'pH In-Situ' },
              { key: 'temperatura_agua_c', label: 'Temp (°C)' },
              { key: 'oxigeno_disuelto_mgl', label: 'OD (mg/L)' },
              { key: 'conductividad_uscm', label: 'Cond (µS/cm)' },
              { key: 'responsable_toma', label: 'Responsable' },
            ]}
          />
        )}

        {/* DETALLE Y VISTA PREVIA DE IMPRESIÓN (MODAL DE MONITOREO) */}
        {selectedMonitoreoCustodia && (
          <div className="hidden md:flex fixed inset-0 bg-black/60 backdrop-blur-sm z-50 items-center justify-center p-unit-md print:hidden animate-fade-in">
            <div className="bg-surface-container-lowest rounded-2xl max-w-4xl w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
              <div className="p-unit-md bg-surface-container-low border-b border-outline-variant flex justify-between items-center">
                <div className="flex items-center gap-unit-sm">
                  <span className="material-symbols-outlined text-primary">article</span>
                  <h4 className="font-bold text-on-surface">Detalle de Cadena de Custodia del Monitoreo</h4>
                </div>
                <button 
                  onClick={() => setSelectedMonitoreoCustodia(null)}
                  className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="p-unit-lg flex-grow overflow-y-auto space-y-6">
                {(() => {
                  const muestrasLote = muestras.filter(m => m.id_monitoreo === selectedMonitoreoCustodia);
                  const mBase = muestrasLote[0];
                  if (!mBase) return null;
                  return (
                    <>
                      <div className="flex justify-between items-center bg-primary/5 border border-primary/20 p-unit-md rounded-2xl">
                        <div>
                          <p className="text-xs uppercase font-bold text-on-surface-variant">ID Monitoreo</p>
                          <p className="text-headline-sm font-bold font-mono text-primary">{selectedMonitoreoCustodia}</p>
                        </div>
                        <div className="text-center px-4">
                          <p className="text-xs uppercase font-bold text-on-surface-variant">Tipo de Monitoreo</p>
                          <p className="text-body-lg font-bold text-on-surface mt-0.5">{mBase.metricas?._tipoMonitoreo || 'N/A'}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs uppercase font-bold text-on-surface-variant">Muestras Totales</p>
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-white border border-outline-variant/60 text-on-surface mt-1">
                            {muestrasLote.length} Muestras
                          </span>
                        </div>
                      </div>

                      {/* Grid de metadatos comunes */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-surface-container-low/40 p-3.5 rounded-xl border border-outline-variant/30">
                          <p className="text-[10px] uppercase font-bold text-on-surface-variant">Estación</p>
                          <p className="text-body-md font-bold text-on-surface mt-0.5 truncate" title={mBase.estaciones_monitoreo?.nombre}>{mBase.estaciones_monitoreo?.nombre}</p>
                        </div>
                        <div className="bg-surface-container-low/40 p-3.5 rounded-xl border border-outline-variant/30">
                          <p className="text-[10px] uppercase font-bold text-on-surface-variant">Matriz</p>
                          <p className="text-body-md font-bold text-on-surface mt-0.5">{mBase.estaciones_monitoreo?.tipo_matriz}</p>
                        </div>
                        <div className="bg-surface-container-low/40 p-3.5 rounded-xl border border-outline-variant/30">
                          <p className="text-[10px] uppercase font-bold text-on-surface-variant">Fecha Recolección</p>
                          <p className="text-body-sm font-bold text-on-surface mt-0.5">
                            {new Date(mBase.fecha_recoleccion).toLocaleDateString('es-CO')} {mBase.hora_monitoreo}
                          </p>
                        </div>
                        <div className="bg-surface-container-low/40 p-3.5 rounded-xl border border-outline-variant/30">
                          <p className="text-[10px] uppercase font-bold text-on-surface-variant">Analista</p>
                          <p className="text-body-sm font-bold text-on-surface mt-0.5 truncate">{mBase.usuarios?.nombre_completo}</p>
                        </div>
                      </div>

                      {/* Tabla interactiva de muestras individuales */}
                      <div>
                        <h5 className="font-bold text-on-surface mb-3 flex items-center gap-2">
                          <span className="material-symbols-outlined text-[20px] text-primary">science</span>
                          Relación de Muestras
                        </h5>
                        <div className="border border-outline-variant rounded-xl overflow-hidden">
                          <table className="w-full text-left border-collapse">
                            <thead className="bg-surface-container-low border-b border-outline-variant">
                              <tr>
                                <th className="px-4 py-3 text-xs font-bold text-on-surface-variant uppercase">Código Interno</th>
                                <th className="px-4 py-3 text-xs font-bold text-on-surface-variant uppercase">Nombre</th>
                                <th className="px-4 py-3 text-xs font-bold text-on-surface-variant uppercase">Hora</th>
                                <th className="px-4 py-3 text-xs font-bold text-on-surface-variant uppercase">Estado</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant">
                              {muestrasLote.map(muestra => (
                                <tr key={muestra.id} className="hover:bg-surface-container-lowest/50 transition-colors">
                                  <td className="px-4 py-3 text-sm font-mono font-bold text-primary">{muestra.codigo_interno}</td>
                                  <td className="px-4 py-3 text-sm text-on-surface">{muestra.nombre_muestra || 'Sin Nombre'}</td>
                                  <td className="px-4 py-3 text-sm text-on-surface">
                                    <input 
                                      type="time" 
                                      defaultValue={muestra.hora_monitoreo || ''}
                                      onBlur={async (e) => {
                                        const nuevaHora = e.target.value
                                        if (nuevaHora !== muestra.hora_monitoreo) {
                                          await actualizarHoraMuestra(muestra.id, nuevaHora)
                                          // Update local state is not strictly needed because we revalidatePath in actions, 
                                          // but it helps if it feels slow. We'll rely on revalidate/refresh for now or local state if needed.
                                          setMuestras(prev => prev.map(m => m.id === muestra.id ? { ...m, hora_monitoreo: nuevaHora } : m))
                                        }
                                      }}
                                      className="bg-white border border-outline-variant rounded px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-primary"
                                    />
                                  </td>
                                  <td className="px-4 py-3">
                                    <span className={`inline-flex px-2 py-1 rounded text-[10px] font-bold border uppercase ${
                                      muestra.estado === 'registrada' ? 'bg-amber-500/15 text-amber-900 border-amber-500/40' :
                                      muestra.estado === 'en_analisis' ? 'bg-blue-500/15 text-blue-800 border-blue-500/30' :
                                      muestra.estado === 'completada' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                      'bg-surface-container text-on-surface-variant border-outline-variant'
                                    }`}>
                                      {muestra.estado.replace('_', ' ')}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Botón de impresión y cierre */}
              <div className="p-unit-md bg-surface-container-low border-t border-outline-variant flex justify-end items-center gap-unit-md">
                <button 
                  onClick={handlePrint}
                  className="bg-primary hover:bg-primary-container text-on-primary text-sm font-bold px-5 py-2.5 rounded-xl transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">print</span>
                  Imprimir Acta de Monitoreo
                </button>
                <button 
                  onClick={handlePrintEtiquetas}
                  className="bg-secondary hover:bg-secondary-container text-on-secondary hover:text-on-secondary-container text-sm font-bold px-5 py-2.5 rounded-xl transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">label</span>
                  Imprimir Etiquetas
                </button>
                <button 
                  onClick={() => setSelectedMonitoreoCustodia(null)}
                  className="border border-outline-variant text-on-surface text-sm font-bold px-5 py-2.5 rounded-xl cursor-pointer hover:bg-surface-container-high transition-colors"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* VISTA PARA IMPRESIÓN DE ETIQUETAS */}
        {selectedMonitoreoCustodia && printMode === 'etiquetas' && (
          <div className="hidden print:block bg-white text-black font-sans w-full mx-auto">
            <style type="text/css" media="print">
              {`
                @page { size: letter portrait; margin: 10mm; }
                body { background: white !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                .etiqueta { page-break-inside: avoid; }
              `}
            </style>
            <div className="grid grid-cols-2 gap-4">
              {muestras.filter(m => m.id_monitoreo === selectedMonitoreoCustodia).map(m => (
                <div key={m.id} className="etiqueta border-2 border-black p-4 rounded-xl flex flex-col gap-2">
                  <div className="flex justify-between items-start border-b-2 border-black pb-2 mb-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-lg">MUESTRA AMBIENTAL</h3>
                    </div>
                    <span className="font-mono text-sm border border-black px-2 py-1 bg-gray-100 rounded-lg">{m.codigo_interno}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                    <div><span className="font-bold uppercase text-[10px] block text-gray-500">Monitoreo ID</span> {m.id_monitoreo}</div>
                    <div><span className="font-bold uppercase text-[10px] block text-gray-500">Solicitud</span> {m.solicitudes_servicio?.radicado || 'N/A'}</div>
                    <div><span className="font-bold uppercase text-[10px] block text-gray-500">Nombre Muestra</span> {m.nombre_muestra || '___'}</div>
                    <div><span className="font-bold uppercase text-[10px] block text-gray-500">Fecha Recolección</span> {m.fecha_recoleccion ? new Date(m.fecha_recoleccion).toLocaleDateString() : '___'}</div>
                    <div><span className="font-bold uppercase text-[10px] block text-gray-500">Envase(s)</span> {renderEnvases(m.metricas)}</div>
                    <div><span className="font-bold uppercase text-[10px] block text-gray-500">Preservación</span> {renderPreservacion(m.metricas)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MODAL DE CREACIÓN DE MUESTRAS */}
        {modalOpen && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-unit-md">
            <div className="bg-surface-container-lowest rounded-2xl max-w-xl w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col max-h-[90vh] animate-scale-up">
              <div className="p-unit-md bg-surface-container-low border-b border-outline-variant flex justify-between items-center">
                <div className="flex items-center gap-unit-sm">
                  <span className="material-symbols-outlined text-primary">add_circle</span>
                  <h4 className="font-bold text-on-surface">Crear Monitoreo</h4>
                </div>
                <button 
                  onClick={handleCancelarMuestra}
                  className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full cursor-pointer"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <form onSubmit={handleGuardarMuestra} className="flex-grow overflow-y-auto p-unit-lg space-y-5">
                {/* Solicitud Radicada */}
                <div className="space-y-1.5">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Solicitud Radicada</label>
                  <select 
                    value={formSolicitudId}
                    onChange={(e) => setFormSolicitudId(e.target.value)}
                    required
                    className="w-full bg-white border border-outline-variant rounded-xl px-4 py-3 text-body-md outline-none focus:ring-2 focus:ring-primary appearance-none cursor-pointer"
                  >
                    <option value="" disabled>Seleccione una solicitud...</option>
                    {solicitudesActivas.map(solic => (
                      <option key={solic.id} value={solic.id}>
                        {solic.radicado} - {solic.clientes?.nombre_empresa || 'Interna'} ({solic.tipo_solicitud})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Estación de Monitoreo (Searchable Combobox) */}
                <div ref={dropdownWrapperRef} className="space-y-1.5 relative">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Estación de Monitoreo</label>
                  <div className="relative flex items-center">
                    <input 
                      type="text" 
                      value={busquedaEstacion} 
                      onChange={(e) => {
                        const val = e.target.value;
                        setBusquedaEstacion(val);
                        setDropdownEstacionOpen(true);
                        // Buscar coincidencia exacta
                        const match = estaciones.find(est => est.nombre.toLowerCase() === val.toLowerCase());
                        if (match) {
                          setFormEstacionId(match.id);
                        }
                      }}
                      onFocus={() => setDropdownEstacionOpen(true)}
                      onBlur={() => {
                        // Delay para permitir que el clic en la opción se registre
                        setTimeout(() => {
                          setDropdownEstacionOpen(false);
                          // Si no coincide con nada, revertimos al último seleccionado
                          const selected = estaciones.find(est => est.id === latestEstacionId.current);
                          if (selected) {
                            if (selected.nombre !== latestBusqueda.current) {
                              setBusquedaEstacion(selected.nombre);
                            }
                          } else {
                            // Si está vacío o no es válido, dejamos vacío para mostrar el placeholder
                            setFormEstacionId('');
                            setBusquedaEstacion('');
                          }
                        }, 250);
                      }}
                      placeholder="Escribe para buscar estación..."
                      required
                      className="w-full bg-white border border-outline-variant rounded-xl pl-4 pr-10 py-3 text-body-md outline-none focus:ring-2 focus:ring-primary"
                    />
                    <button 
                      type="button"
                      onClick={() => setDropdownEstacionOpen(!dropdownEstacionOpen)}
                      className="absolute right-3 text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined">arrow_drop_down</span>
                    </button>
                  </div>

                  {/* Dropdown de Opciones */}
                  {dropdownEstacionOpen && (
                    <div className="absolute left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-outline-variant rounded-xl shadow-xl z-50 divide-y divide-outline-variant/30">
                      {estaciones
                        .filter(est =>
                          est.nombre.toLowerCase().includes(busquedaEstacion.toLowerCase()) ||
                          (est.codigo_estacion || '').toLowerCase().includes(busquedaEstacion.toLowerCase())
                        )
                        .map(est => (
                          <button
                            key={est.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setFormEstacionId(est.id);
                              setBusquedaEstacion(est.nombre);
                              setDropdownEstacionOpen(false);
                            }}
                            className={`w-full text-left px-4 py-3 text-body-sm hover:bg-primary/5 transition-colors flex justify-between items-center ${
                              formEstacionId === est.id ? 'bg-primary/5 font-bold text-primary' : 'text-on-surface'
                            }`}
                          >
                            <span>{est.nombre}</span>
                            {est.codigo_estacion && (
                              <span className="font-mono text-xs text-primary bg-primary/10 px-2 py-0.5 rounded">
                                {est.codigo_estacion}
                              </span>
                            )}
                          </button>
                        ))}
                      {estaciones.filter(est => est.nombre.toLowerCase().includes(busquedaEstacion.toLowerCase())).length === 0 && (
                        <div className="px-4 py-3 text-body-sm text-on-surface-variant italic">No se encontraron estaciones</div>
                      )}
                    </div>
                  )}
                </div>

                {/* Analista Responsable del Proceso */}
                <div className="space-y-1.5">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Analista Responsable del Proceso</label>
                  <div className="relative">
                    <select 
                      value={formAnalistaId} 
                      onChange={(e) => setFormAnalistaId(e.target.value)}
                      required
                      className="w-full bg-white border border-outline-variant rounded-xl px-4 py-3 text-body-md outline-none focus:ring-2 focus:ring-primary appearance-none cursor-pointer"
                    >
                      <option value="" disabled hidden>Seleccione un analista...</option>
                      {analistas.map(an => (
                        <option key={an.id} value={an.id}>{an.nombre_completo} - {(an.rol || '').toUpperCase()}</option>
                      ))}
                    </select>
                    <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">arrow_drop_down</span>
                  </div>
                </div>

                {/* Responsable del Muestreo */}
                <div className="space-y-1.5">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Responsable del Muestreo</label>
                  <div className="relative">
                    <select 
                      value={formResponsableMuestreoId} 
                      onChange={(e) => setFormResponsableMuestreoId(e.target.value)}
                      required
                      className="w-full bg-white border border-outline-variant rounded-xl px-4 py-3 text-body-md outline-none focus:ring-2 focus:ring-primary appearance-none cursor-pointer"
                    >
                      <option value="" disabled hidden>Seleccione al responsable del muestreo...</option>
                      {analistas.map(an => (
                        <option key={an.id} value={an.id}>{an.nombre_completo} - {(an.rol || '').toUpperCase()}</option>
                      ))}
                    </select>
                    <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">arrow_drop_down</span>
                  </div>
                </div>
                {/* Grid para Fecha y Cantidad */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Fecha de Recolección */}
                  <div className="space-y-1.5">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Fecha de Recolección</label>
                    <div className="relative flex items-center">
                      <input 
                        type="date" 
                        value={formFechaRecoleccion}
                        onChange={(e) => setFormFechaRecoleccion(e.target.value)}
                        required
                        className="w-full bg-white border border-outline-variant rounded-xl px-4 py-3 text-body-md outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Cantidad de Muestras</label>
                    <div className="relative flex items-center">
                      <input 
                        id="cantidad-muestras-input"
                        type="number" 
                        min={1}
                        max={20}
                        value={formCantidadMuestras}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          if (!isNaN(val)) {
                            setFormCantidadMuestras(Math.min(20, Math.max(1, val)));
                          }
                        }}
                        required
                        className="w-full bg-white border border-outline-variant rounded-xl px-4 py-3 text-body-md outline-none focus:ring-2 focus:ring-primary font-bold"
                      />
                    </div>
                  </div>
                </div>
                {/* Envases Requeridos por Muestra (Lista Dinámica) */}
                <div className="border border-outline-variant rounded-xl p-4 space-y-4 bg-surface-container-lowest">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="material-symbols-outlined text-primary">inventory_2</span>
                    <h5 className="font-bold text-on-surface text-sm uppercase">Envases a llevar por Muestra</h5>
                  </div>
                  
                  {(() => {
                    const sumAdded = formEnvasesConfig.filter(e => e.tipoEnvase === formTempTipoEnvase).reduce((acc, curr) => acc + curr.cantidad, 0);
                    const maxAllowed = Math.max(0, formCantidadMuestras - sumAdded);
                    
                    return (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                          <div className="space-y-1.5">
                            <label className="text-[10px] uppercase font-bold text-on-surface-variant">¿Para cuántas muestras?</label>
                            <input 
                              type="number" 
                              min={1}
                              max={maxAllowed > 0 ? maxAllowed : 1}
                              value={formTempCantidadEnvases}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 1;
                                setFormTempCantidadEnvases(Math.max(1, val)); // Removed Math.min(maxAllowed, ...) to let user type and see alert
                              }}
                              className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2.5 text-body-md outline-none focus:ring-2 focus:ring-primary"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] uppercase font-bold text-on-surface-variant">Tipo de Envase</label>
                            <select 
                              value={formTempTipoEnvase} 
                              onChange={(e) => {
                                const newTipo = e.target.value;
                                setFormTempTipoEnvase(newTipo);
                                const newSum = formEnvasesConfig.filter(env => env.tipoEnvase === newTipo).reduce((acc, curr) => acc + curr.cantidad, 0);
                                const newMax = Math.max(0, formCantidadMuestras - newSum);
                                // Not capping it on change so they don't get surprised, they just get an alert when adding
                              }}
                              className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2.5 text-body-md outline-none focus:ring-2 focus:ring-primary appearance-none"
                            >
                              <option value="Vidrio">Vidrio</option>
                              <option value="Polipropileno">Polipropileno</option>
                              <option value="Polipropileno boca ancha">Polipropileno boca ancha</option>
                              <option value="Bolsa plástica esterilizada">Bolsa plástica esterilizada</option>
                              <option value="Envase opaco (contra luz UV)">Envase opaco (contra luz UV)</option>
                            </select>
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] uppercase font-bold text-on-surface-variant">Preservación</label>
                            <select 
                              value={formTempPreservacion} 
                              onChange={(e) => setFormTempPreservacion(e.target.value)}
                              className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2.5 text-body-md outline-none focus:ring-2 focus:ring-primary appearance-none"
                            >
                              <option value="Solo refrigerada">Solo refrigerada</option>
                              <option value="Refrigerada + Acidificada">Refrigerada + Acidificada</option>
                              <option value="Ninguna (T ambiente)">Ninguna (T ambiente)</option>
                            </select>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (maxAllowed === 0) {
                              alert(`Ya has alcanzado el máximo de envases permitidos (${formCantidadMuestras}) para el tipo: ${formTempTipoEnvase}`);
                              return;
                            }
                            if (formTempCantidadEnvases > maxAllowed) {
                              alert(`No puedes agregar ${formTempCantidadEnvases}. Solo puedes agregar ${maxAllowed} envases más de ${formTempTipoEnvase}`);
                              return;
                            }
                            
                            setFormEnvasesConfig([...formEnvasesConfig, {
                              id: crypto.randomUUID(),
                              cantidad: formTempCantidadEnvases,
                              tipoEnvase: formTempTipoEnvase,
                              preservacion: formTempPreservacion
                            }]);
                            setFormTempCantidadEnvases(1);
                          }}
                          className="w-full border border-primary text-primary hover:bg-primary/5 text-sm font-bold py-2 rounded-xl transition-colors flex items-center justify-center gap-1"
                        >
                          <span className="material-symbols-outlined text-[18px]">add</span>
                          Agregar a la lista
                        </button>
                      </>
                    )
                  })()}

                  {/* Listado */}
                  {formEnvasesConfig.length > 0 && (
                    <div className="mt-4 space-y-2">
                      {formEnvasesConfig.map((envase) => (
                        <div key={envase.id} className="flex items-center justify-between bg-surface-container-low px-3 py-2 rounded-lg border border-outline-variant/50">
                          <div className="text-sm">
                            <span className="font-bold">{envase.cantidad}x</span> {envase.tipoEnvase} <span className="text-on-surface-variant text-xs">({envase.preservacion})</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setFormEnvasesConfig(formEnvasesConfig.filter(e => e.id !== envase.id))}
                            className="text-error hover:bg-error/10 p-1 rounded-md transition-colors flex items-center"
                          >
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                          </button>
                        </div>
                      ))}
                      
                      <div className="pt-3 border-t border-outline-variant flex justify-between items-center text-sm font-bold">
                        <span className="text-on-surface-variant">Total Botellas/Envases:</span>
                        <span className="text-primary bg-primary/10 px-2 py-0.5 rounded">{formEnvasesConfig.reduce((acc, curr) => acc + curr.cantidad, 0)}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Campo Matriz de Monitoreo */}
                <div className="space-y-1.5">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Matriz de Monitoreo</label>
                  <div className="relative">
                    <select 
                      value={formTipoMatriz} 
                      onChange={(e) => setFormTipoMatriz(e.target.value)}
                      required
                      className="w-full bg-white border border-outline-variant rounded-xl px-4 py-3 text-body-md outline-none focus:ring-2 focus:ring-primary appearance-none cursor-pointer"
                    >
                      <option value="" disabled hidden>Seleccione la matriz...</option>
                      <option value="Agua Superficial">Agua Superficial</option>
                      <option value="Agua Industrial">Agua Industrial</option>
                      <option value="Vertimiento">Vertimiento</option>
                      <option value="Agua Potable">Agua Potable</option>
                      <option value="Lodo">Lodo</option>
                      <option value="Alimento / Fruta">Alimento / Fruta</option>
                    </select>
                    <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">arrow_drop_down</span>
                  </div>
                </div>

                {/* Botones de acción */}
                <div className="pt-4 border-t border-outline-variant flex justify-end gap-3">
                  <button 
                    type="button" 
                    onClick={handleCancelarMuestra}
                    className="border border-outline-variant text-on-surface text-sm font-bold px-5 py-2.5 rounded-xl cursor-pointer hover:bg-surface-container-high transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="bg-primary hover:bg-primary-container text-on-primary text-sm font-bold px-6 py-2.5 rounded-xl cursor-pointer flex items-center gap-1.5 transition-all shadow-md active:scale-95 disabled:opacity-50"
                  >
                    {isSubmitting ? 'Registrando...' : 'Guardar y Generar'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL PARA AGREGAR/EDITAR NOMBRE DE LA MUESTRA */}
        {nombreModalOpen && targetMuestra && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-unit-md">
            <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col animate-scale-up">
              <div className="p-unit-md bg-surface-container-low border-b border-outline-variant flex justify-between items-center">
                <div className="flex items-center gap-unit-sm">
                  <span className="material-symbols-outlined text-primary">edit_note</span>
                  <h4 className="font-bold text-on-surface">Agregar Nombre a la Muestra</h4>
                </div>
                <button 
                  onClick={handleCancelarNombre}
                  className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full cursor-pointer"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <form onSubmit={handleGuardarNombre} className="p-unit-lg space-y-4">
                <div>
                  <p className="text-xs uppercase font-bold text-on-surface-variant mb-1">Código de Muestra</p>
                  <p className="text-body-md font-bold font-mono text-primary bg-primary/5 px-3 py-2 rounded-lg border border-primary/20">{targetMuestra.codigo_interno}</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs uppercase font-bold text-on-surface-variant">Nombre de la Muestra</label>
                  <input 
                    type="text" 
                    value={tempNombre} 
                    onChange={(e) => setTempNombre(e.target.value)}
                    placeholder="Ej. Agua Superficial - Muelle 1"
                    required
                    className="w-full bg-white border border-outline-variant rounded-xl px-4 py-3 text-body-md outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div className="pt-4 border-t border-outline-variant flex justify-end gap-3">
                  <button 
                    type="button" 
                    onClick={handleCancelarNombre}
                    className="border border-outline-variant text-on-surface text-sm font-bold px-5 py-2.5 rounded-xl cursor-pointer hover:bg-surface-container-high transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="bg-primary hover:bg-primary-container text-on-primary text-sm font-bold px-6 py-2.5 rounded-xl cursor-pointer flex items-center gap-1.5 transition-all shadow-md active:scale-95 disabled:opacity-50"
                  >
                    {isSubmitting ? 'Guardando...' : 'Guardar Nombre'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL PARA AGREGAR/EDITAR GPS DE LA ESTACIÓN */}
        {gpsModalOpen && targetMuestra && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-unit-md">
            <div className="bg-surface-container-lowest rounded-2xl max-w-md w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col animate-scale-up">
              <div className="p-unit-md bg-surface-container-low border-b border-outline-variant flex justify-between items-center">
                <div className="flex items-center gap-unit-sm">
                  <span className="material-symbols-outlined text-amber-700">pin_drop</span>
                  <h4 className="font-bold text-on-surface">Agregar Coordenadas GPS</h4>
                </div>
                <button 
                  onClick={handleCancelarGps}
                  className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full cursor-pointer"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <form onSubmit={handleGuardarGps} className="p-unit-lg space-y-4">
                <div>
                  <p className="text-xs uppercase font-bold text-on-surface-variant mb-1">Estación Asociada</p>
                  <p className="text-body-md font-bold text-on-surface bg-surface-container-low px-3 py-2 rounded-lg border border-outline-variant/40">{targetMuestra.estaciones_monitoreo?.nombre}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Latitud</label>
                    <input 
                      type="number" 
                      step="any"
                      value={tempLat} 
                      onChange={(e) => setTempLat(e.target.value)}
                      placeholder="Ej. 10.4083"
                      required
                      className="w-full bg-white border border-outline-variant rounded-xl px-4 py-3 text-body-md outline-none focus:ring-2 focus:ring-primary font-bold"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs uppercase font-bold text-on-surface-variant">Longitud</label>
                    <input 
                      type="number" 
                      step="any"
                      value={tempLng} 
                      onChange={(e) => setTempLng(e.target.value)}
                      placeholder="Ej. -75.5084"
                      required
                      className="w-full bg-white border border-outline-variant rounded-xl px-4 py-3 text-body-md outline-none focus:ring-2 focus:ring-primary font-bold"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-outline-variant flex justify-end gap-3">
                  <button 
                    type="button" 
                    onClick={handleCancelarGps}
                    className="border border-outline-variant text-on-surface text-sm font-bold px-5 py-2.5 rounded-xl cursor-pointer hover:bg-surface-container-high transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="bg-primary hover:bg-primary-container text-on-primary text-sm font-bold px-6 py-2.5 rounded-xl cursor-pointer flex items-center gap-1.5 transition-all shadow-md active:scale-95 disabled:opacity-50"
                  >
                    {isSubmitting ? 'Guardando...' : 'Actualizar GPS'}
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
                  onClick={() => setDeleteModal({ isOpen: false, type: 'muestra', id: '', motivo: '' })}
                  className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full cursor-pointer"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="p-unit-lg space-y-4">
                <p className="text-body-md text-on-surface">
                  ¿Está seguro que desea eliminar permanentemente {deleteModal.type === 'muestra' ? 'esta muestra' : 'este monitoreo completo y todas sus muestras'}? Esta acción no se puede deshacer.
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
                    onClick={() => setDeleteModal({ isOpen: false, type: 'muestra', id: '', motivo: '' })}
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
    </>
  )
}
