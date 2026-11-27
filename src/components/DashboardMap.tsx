'use client'

import { useState, useEffect, useRef } from 'react'

interface MuestraInfo {
  id: string
  codigo_interno: string
  estado: string
  fecha_recoleccion: string
}

interface EstacionWithMuestras {
  id: string
  nombre: string
  latitud: number | null
  longitud: number | null
  muestras: MuestraInfo[]
}

interface DashboardMapProps {
  estaciones: EstacionWithMuestras[]
}

export default function DashboardMap({ estaciones }: DashboardMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const [mapApiLoaded, setMapApiLoaded] = useState(false)
  const [useLeaflet, setUseLeaflet] = useState(true)
  const [leafletLoaded, setLeafletLoaded] = useState(false)

  // Cargar Google Maps o detectar fallo de autenticación
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // Capturar fallos de autenticación de Google Maps (como ApiProjectMapError o problemas de billing)
      (window as any).gm_authFailure = () => {
        console.warn("Google Maps auth failed, switching to Leaflet fallback...");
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
        const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';
        script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&v=weekly`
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

    let mapInstance: any = null;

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

      mapInstance = L.map(leafletMapDiv, {
        zoomControl: true,
        attributionControl: true
      }).setView([10.3997, -75.5144], 12);

      // OpenStreetMap - Capa 100% libre, gratuita y sin API Key
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
      }).addTo(mapInstance);

      estaciones.forEach((est) => {
        if (!est.latitud || !est.longitud) return;

        const tieneMuestrasActivas = est.muestras.some((m) => m.estado !== 'completada');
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

        const marker = L.marker([Number(est.latitud), Number(est.longitud)], { icon: customIcon }).addTo(mapInstance);

        const popupContent = `
          <div style="padding: 6px; font-family: system-ui, sans-serif; font-size: 13px; color: #1e293b; max-w: 220px; line-height: 1.4;">
            <h4 style="margin: 0 0 6px 0; font-weight: bold; color: #0284c7; font-size: 14px;">${est.nombre}</h4>
            <p style="margin: 0 0 4px 0;"><strong>Coordenadas:</strong> ${est.latitud.toFixed(4)}, ${est.longitud.toFixed(4)}</p>
            <p style="margin: 0; color: ${tieneMuestrasActivas ? '#d97706' : '#059669'}; font-weight: bold;">
              ${tieneMuestrasActivas ? '⚠️ Muestra Activa' : '✅ Sin Muestras Pendientes'}
            </p>
          </div>
        `;
        marker.bindPopup(popupContent);
      });

    } else {
      // --- RENDERIZADO CON GOOGLE MAPS ---
      if (!mapApiLoaded || !(window as any).google?.maps) return;

      const cartagenaCenter = { lat: 10.3997, lng: -75.5144 }
      mapInstance = new (window as any).google.maps.Map(mapRef.current, {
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

        const tieneMuestrasActivas = est.muestras.some((m) => m.estado !== 'completada')
        const markerColor = tieneMuestrasActivas ? '#d97706' : '#059669'

        const marker = new (window as any).google.maps.Marker({
          position: { lat: Number(est.latitud), lng: Number(est.longitud) },
          map: mapInstance,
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
              <p style="margin: 0 0 4px 0;"><strong>Coordenadas:</strong> ${est.latitud.toFixed(4)}, ${est.longitud.toFixed(4)}</p>
              <p style="margin: 0; color: ${markerColor}; font-weight: bold;">
                ${tieneMuestrasActivas ? '⚠️ Muestra Activa' : '✅ Sin Muestras Pendientes'}
              </p>
            </div>
          `
        })

        marker.addListener('click', () => {
          infoWindow.open(mapInstance, marker)
        })
      })
    }

    // Cleanup function to prevent memory leaks
    return () => {
      if (useLeaflet && mapInstance) {
        mapInstance.remove();
      }
    };
  }, [mapApiLoaded, useLeaflet, leafletLoaded, estaciones])

  return (
    <div className="relative z-0 flex-grow bg-surface-container-high h-[360px] overflow-hidden rounded-b-xl border-t border-outline-variant select-none">
      <div 
        ref={mapRef} 
        className="w-full h-full [&_.leaflet-pane]:z-[10] [&_.leaflet-control-container]:z-[20]"
      />
    </div>
  )
}
