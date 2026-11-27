'use client'

import { useState, useEffect, useRef } from 'react'

interface LocationPickerMapProps {
  initialLat?: number
  initialLng?: number
  onChange: (lat: number, lng: number) => void
}

export default function LocationPickerMap({ initialLat, initialLng, onChange }: LocationPickerMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const [mapApiLoaded, setMapApiLoaded] = useState(false)
  const [useLeaflet, setUseLeaflet] = useState(true)
  const [leafletLoaded, setLeafletLoaded] = useState(false)

  // Cartagena by default
  const defaultCenter = { lat: 10.3997, lng: -75.5144 }
  
  const currentCenter = initialLat && initialLng && !isNaN(initialLat) && !isNaN(initialLng)
    ? { lat: initialLat, lng: initialLng }
    : defaultCenter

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
      // Add CSS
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

  // 2. Inicializar Mapa y Marcador
  useEffect(() => {
    if (typeof window === 'undefined' || !mapRef.current) return;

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
        attributionControl: false
      }).setView([currentCenter.lat, currentCenter.lng], 13);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
      }).addTo(mapInstance);

      let currentMarker: any = null;

      if (initialLat && initialLng && !isNaN(initialLat) && !isNaN(initialLng)) {
        currentMarker = L.marker([initialLat, initialLng]).addTo(mapInstance);
      }

      mapInstance.on('click', (e: any) => {
        const lat = e.latlng.lat;
        const lng = e.latlng.lng;
        
        if (currentMarker) {
          currentMarker.setLatLng([lat, lng]);
        } else {
          currentMarker = L.marker([lat, lng]).addTo(mapInstance);
        }
        
        onChange(lat, lng);
      });

    } else {
      // --- GOOGLE MAPS ---
      if (!mapApiLoaded || !(window as any).google?.maps) return;

      mapInstance = new (window as any).google.maps.Map(mapRef.current, {
        center: currentCenter,
        zoom: 13,
        disableDefaultUI: false,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        styles: [
          { elementType: "geometry", stylers: [{ color: "#f5f5f5" }] },
          { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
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

      let currentMarker: any = null;

      if (initialLat && initialLng && !isNaN(initialLat) && !isNaN(initialLng)) {
        currentMarker = new (window as any).google.maps.Marker({
          position: currentCenter,
          map: mapInstance,
          animation: (window as any).google.maps.Animation.DROP
        });
      }

      mapInstance.addListener('click', (e: any) => {
        const lat = e.latLng.lat();
        const lng = e.latLng.lng();

        if (currentMarker) {
          currentMarker.setPosition({ lat, lng });
        } else {
          currentMarker = new (window as any).google.maps.Marker({
            position: { lat, lng },
            map: mapInstance,
            animation: (window as any).google.maps.Animation.DROP
          });
        }
        
        onChange(lat, lng);
      });
    }

    return () => {
      if (useLeaflet && mapInstance) {
        mapInstance.remove();
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapApiLoaded, useLeaflet, leafletLoaded]);

  return (
    <div className="w-full h-48 sm:h-56 rounded-xl border border-outline-variant overflow-hidden bg-surface-container-high relative z-0">
      <div ref={mapRef} className="w-full h-full" />
      <div className="absolute top-2 left-2 bg-white/90 backdrop-blur-sm px-3 py-1.5 rounded-lg shadow-sm border border-outline-variant/30 pointer-events-none z-[400]">
        <p className="text-[10px] font-bold text-on-surface flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[14px] text-primary">touch_app</span>
          Haz clic en el mapa para ubicar la estación
        </p>
      </div>
    </div>
  )
}
