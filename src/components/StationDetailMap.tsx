'use client'

import { useState, useEffect, useRef } from 'react'

interface StationDetailMapProps {
  lat: number
  lng: number
  nombre: string
}

export default function StationDetailMap({ lat, lng, nombre }: StationDetailMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const [mapApiLoaded, setMapApiLoaded] = useState(false)
  const [useLeaflet, setUseLeaflet] = useState(true)
  const [leafletLoaded, setLeafletLoaded] = useState(false)

  // 1. Cargar el script de Google Maps o Leaflet (Fallback)
  useEffect(() => {
    if (typeof window !== 'undefined') {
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
        const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ''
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
      
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);

      const script = document.createElement('script');
      script.id = 'leaflet-js-script';
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.async = true;
      script.defer = true;
      script.onload = () => setLeafletLoaded(true);
      document.head.appendChild(script);
    }
  }, [useLeaflet])

  // 2. Inicializar Mapa y Marcador Fijo
  useEffect(() => {
    if (typeof window === 'undefined' || !mapRef.current) return;
    if (isNaN(lat) || isNaN(lng)) return;

    let mapInstance: any = null;

    if (useLeaflet) {
      // --- LEAFLET ---
      if (!leafletLoaded || !(window as any).L) return;
      const L = (window as any).L;

      const container = mapRef.current;
      container.innerHTML = '';
      const leafletMapDiv = document.createElement('div');
      leafletMapDiv.className = 'w-full h-full';
      container.appendChild(leafletMapDiv);

      mapInstance = L.map(leafletMapDiv, {
        zoomControl: true,
        attributionControl: false,
        dragging: false,
        scrollWheelZoom: false,
        doubleClickZoom: false
      }).setView([lat, lng], 15);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
      }).addTo(mapInstance);

      // Icono custom para la estacion
      const customIcon = L.divIcon({
        className: 'custom-leaflet-marker',
        html: `
          <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; transform: translateY(-50%);">
            <div style="background-color: #0284c7; width: 14px; height: 14px; border-radius: 50%; border: 2.5px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>
          </div>
        `,
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      });

      L.marker([lat, lng], { icon: customIcon }).addTo(mapInstance);

    } else {
      // --- GOOGLE MAPS ---
      if (!mapApiLoaded || !(window as any).google?.maps) return;

      const position = { lat, lng };
      mapInstance = new (window as any).google.maps.Map(mapRef.current, {
        center: position,
        zoom: 15,
        disableDefaultUI: true, // Mapa limpio sin controles estorbosos para visualización
        zoomControl: true,
        gestureHandling: 'cooperative', // Permite zoom con control/scroll, pero previene arrastre accidental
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
      });

      new (window as any).google.maps.Marker({
        position: position,
        map: mapInstance,
        title: nombre,
        icon: {
          path: (window as any).google.maps.SymbolPath.CIRCLE,
          fillColor: '#0284c7',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2,
          scale: 7
        }
      });
    }

    return () => {
      if (useLeaflet && mapInstance) {
        mapInstance.remove();
      }
    };
  }, [mapApiLoaded, useLeaflet, leafletLoaded, lat, lng, nombre]);

  return (
    <div className="w-full h-[220px] rounded-xl border border-outline-variant overflow-hidden bg-surface-container-high relative z-0 shadow-inner">
      <div ref={mapRef} className="w-full h-full" />
    </div>
  )
}
