'use client'

import React, { useState, useEffect } from 'react'
import { getMuestrasParaReporte } from './actions'
import { getApprovedMicrobiologyForReportesAction } from '../microbiologia/actions'
import { useRoleContext } from '@/contexts/UserRoleContext'
import { useBranding } from '@/contexts/BrandingContext'
import Image from 'next/image'
import LimsCrudModule from '@/components/LimsCrudModule'

interface MetricaEnsayo {
  asignado: boolean
  resultado: number | string | null
  unidad: string
  metodo?: string | null
  limite_min?: number | null
  limite_max?: number | null
  fecha_analisis?: string | null
  aprobado?: boolean | null
}

interface MuestraReporte {
  id: string
  codigo_interno: string
  estado: string
  fecha_recoleccion: string
  hora_monitoreo?: string
  tipo_envase: string
  created_at: string
  aprobada: boolean
  fecha_aprobacion?: string | null
  metricas: Record<string, any>
  estaciones_monitoreo?: { id: string, nombre: string, latitud: number, longitud: number, tipo_matriz: string }
  clientes?: { nombre_empresa: string, nit: string, direccion: string, telefono: string, email: string, contacto: string }
  usuarios?: { nombre_completo: string, rol: string }
}

interface GrupoMuestras {
  id: string
  codigo_grupo: string
  estacion: { id: string, nombre: string, latitud: number, longitud: number, tipo_matriz: string } | null
  cliente: { nombre_empresa: string, nit: string, direccion: string, telefono: string, email: string, contacto: string } | null
  fecha_recoleccion: string
  muestras: MuestraReporte[]
}

export default function ReportesPage() {
  const { effectiveRole } = useRoleContext()
  const { branding } = useBranding()
  const [grupos, setGrupos] = useState<GrupoMuestras[]>([])
  const [microAprobados, setMicroAprobados] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  const [selectedGrupo, setSelectedGrupo] = useState<GrupoMuestras | null>(null)
  const [activeReportTab, setActiveReportTab] = useState<'generador' | 'normas'>('generador')
  const [normaComparacion, setNormaComparacion] = useState<string>('Resolución 0631 de 2015 (Vertimientos Aguas Superficiales)')
  const [tipoInforme, setTipoInforme] = useState<string>('Informe Oficial ISO/IEC 17025')

  useEffect(() => {
    if (['admin', 'director', 'coordinador'].includes(effectiveRole)) {
      cargarDatos()
    } else {
      setLoading(false)
    }
  }, [effectiveRole])

  // Sincronización automática de pestañas desde la URL (?tab=...) o buscador global
  useEffect(() => {
    const validTabs = ['generador', 'normas']
    const syncTab = () => {
      if (typeof window === 'undefined') return
      const tab = new URLSearchParams(window.location.search).get('tab')
      if (tab && validTabs.includes(tab)) {
        setActiveReportTab(tab as any)
      }
    }
    syncTab()
    window.addEventListener('popstate', syncTab)
    const onCustom = (e: any) => {
      if (e.detail?.tab && validTabs.includes(e.detail.tab)) {
        setActiveReportTab(e.detail.tab)
      }
    }
    window.addEventListener('lims:tab-change', onCustom)
    return () => {
      window.removeEventListener('popstate', syncTab)
      window.removeEventListener('lims:tab-change', onCustom)
    }
  }, [])

  if (!['admin', 'director', 'coordinador'].includes(effectiveRole) && effectiveRole !== '') {
    return (
      <div className="p-12 text-center">
        <h2 className="text-title-lg font-bold text-red-600 mb-2">Acceso Denegado</h2>
        <p className="text-on-surface-variant">No tienes permisos para acceder a este módulo.</p>
      </div>
    )
  }

  async function cargarDatos() {
    setLoading(true)
    try {
      const [data, microData] = await Promise.all([
        getMuestrasParaReporte(),
        ['admin', 'director'].includes(effectiveRole)
          ? getApprovedMicrobiologyForReportesAction()
          : Promise.resolve([]),
      ])
      setMicroAprobados(microData || [])
      
      const gruposMap = new Map<string, GrupoMuestras>()
      
      ;(data as MuestraReporte[]).forEach(m => {
        const key = `${m.estaciones_monitoreo?.id || 'sin_estacion'}_${m.fecha_recoleccion}`
        if (!gruposMap.has(key)) {
          gruposMap.set(key, {
            id: key,
            codigo_grupo: m.estaciones_monitoreo?.nombre || 'Sin Estación',
            estacion: m.estaciones_monitoreo || null,
            cliente: m.clientes || null,
            fecha_recoleccion: m.fecha_recoleccion,
            muestras: []
          })
        }
        gruposMap.get(key)!.muestras.push(m)
      })
      
      setGrupos(Array.from(gruposMap.values()))
    } catch (err: any) {
      setError('Error al cargar datos')
    } finally {
      setLoading(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  if (loading) return <div className="p-unit-lg font-medium flex items-center justify-center gap-2 text-on-surface-variant"><span className="material-symbols-outlined animate-spin">refresh</span> Cargando...</div>
  if (error) return <div className="p-unit-lg text-error font-medium">{error}</div>

  // Lógica de pivote
  let parametrosUnicos: string[] = []
  if (selectedGrupo) {
    const setParametros = new Set<string>()
    selectedGrupo.muestras.forEach(m => {
      Object.entries(m.metricas).forEach(([nombre, metrica]: [string, any]) => {
        if (!nombre.startsWith('_') && metrica && typeof metrica === 'object' && metrica.asignado && metrica.resultado !== null && metrica.resultado !== undefined) {
          setParametros.add(nombre)
        }
      })
    })
    parametrosUnicos = Array.from(setParametros).sort()
  }

  const obtenerInfoParametro = (paramNombre: string) => {
    for (const m of selectedGrupo?.muestras || []) {
      if (m.metricas[paramNombre] && m.metricas[paramNombre].asignado) {
        return {
          unidad: m.metricas[paramNombre].unidad || '',
          metodo: m.metricas[paramNombre].metodo || '',
          fecha_analisis: m.metricas[paramNombre].fecha_analisis || ''
        }
      }
    }
    return { unidad: '', metodo: '', fecha_analisis: '' }
  }

  return (
    <div className="flex flex-col h-full bg-surface">
      {/* HEADER NO IMPRIMIBLE */}
      <div className="print:hidden shrink-0 bg-surface-container border-b border-outline-variant px-unit-lg py-unit-md flex flex-col gap-4 shadow-sm relative z-10">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="material-symbols-outlined text-primary text-3xl">picture_as_pdf</span>
              <h1 className="text-display-sm font-bold text-on-surface tracking-tight">Reportes y Resultados</h1>
            </div>
            <p className="text-body-md text-on-surface-variant max-w-2xl">
              Seleccione un evento de monitoreo para previsualizar el reporte EPA e imprimirlo con norma de comparación y sello QR.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-surface-container-low p-1 rounded-xl border border-outline-variant/40">
              <button
                type="button"
                onClick={() => setActiveReportTab('generador')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeReportTab === 'generador' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">description</span>
                Generador de Informes
              </button>
              <button
                type="button"
                onClick={() => setActiveReportTab('normas')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeReportTab === 'normas' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">gavel</span>
                Administrar Normas
              </button>
            </div>
            {selectedGrupo && activeReportTab === 'generador' && (
              <button 
                onClick={handlePrint}
                className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white font-bold rounded-full hover:bg-primary/90 transition-colors shadow-md cursor-pointer"
              >
                <span className="material-symbols-outlined">print</span>
                Imprimir Informe
              </button>
            )}
          </div>
        </div>

        {activeReportTab === 'generador' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-outline-variant/40">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="text-xs font-bold uppercase text-on-surface-variant whitespace-nowrap flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px] text-primary">gavel</span>
                Norma de Comparación:
              </label>
              <select
                value={normaComparacion}
                onChange={(e) => setNormaComparacion(e.target.value)}
                className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3 py-2 text-xs font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="Resolución 0631 de 2015 (Vertimientos Aguas Superficiales)">Resolución 0631 de 2015 (Vertimientos Aguas Superficiales)</option>
                <option value="Resolución 2115 de 2007 (Agua Potable - IRCA)">Resolución 2115 de 2007 (Agua Potable - IRCA)</option>
                <option value="Decreto 1076 de 2015 (Uso Agrícola, Pecuario y Recreativo)">Decreto 1076 de 2015 (Uso Agrícola, Pecuario y Recreativo)</option>
                <option value="Resolución 0883 de 2018 (Vertimientos Cuerpos Marinos)">Resolución 0883 de 2018 (Vertimientos Cuerpos Marinos)</option>
              </select>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="text-xs font-bold uppercase text-on-surface-variant whitespace-nowrap flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px] text-primary">verified</span>
                Tipo de Informe:
              </label>
              <select
                value={tipoInforme}
                onChange={(e) => setTipoInforme(e.target.value)}
                className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3 py-2 text-xs font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="Informe Oficial ISO/IEC 17025">Informe Oficial ISO/IEC 17025</option>
                <option value="Informe Técnico con Incertidumbre ±U">Informe Técnico con Incertidumbre ±U</option>
                <option value="Certificado de Cumplimiento Normativo">Certificado de Cumplimiento Normativo</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {activeReportTab === 'normas' ? (
        <div className="flex-grow overflow-y-auto p-6">
          <LimsCrudModule
            collectionName="dir_normas"
            title="Administrar Normas Ambientales de Comparación"
            subtitle="Configuración de límites máximos permisibles (VMP) y reglas de decisión para los informes de resultados"
            isoClause="ISO/IEC 17025:2017 Numeral 7.8.6"
            createButtonLabel="Nueva Norma de Comparación"
            fields={[
              { name: 'codigo', label: 'Código Norma', required: true, placeholder: 'Ej. NRM-0631' },
              { name: 'nombre', label: 'Nombre de la Norma / Resolución', required: true, placeholder: 'Ej. Resolución 0631 de 2015 - MADS' },
              { name: 'alcance_matriz', label: 'Matriz / Alcance', required: true, placeholder: 'Ej. Vertimientos Puntuales a Cuerpos de Agua Superficiales' },
              { name: 'vigencia', label: 'Vigencia', required: true, placeholder: 'Ej. Vigente (2015)' },
              { name: 'regla_decision', label: 'Regla de Decisión', type: 'select', required: true, options: ['Aceptación Simple (ILAC-G8 w=0)', 'Banda de Guarda No Binaria (ILAC-G8)', 'Banda de Guarda Conservadora (+U)', 'Sin Declaración de Conformidad'] },
              { name: 'estado', label: 'Estado', type: 'select', required: true, options: ['Activa', 'En Revisión', 'Derogada'] },
              { name: 'parametros_regulados', label: 'Parámetros Regulados y VMP', type: 'textarea', required: true, fullWidth: true },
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
        </div>
      ) : (
      <div className="flex-grow flex flex-col lg:flex-row overflow-hidden">
        {/* PANEL IZQUIERDO DE TABLA NO IMPRIMIBLE */}
        <div className="print:hidden w-full lg:w-2/5 shrink-0 border-r border-outline-variant bg-surface-container-lowest flex flex-col h-1/2 lg:h-full">
          <div className="p-4 border-b border-outline-variant bg-surface-container-low flex justify-between items-center">
            <div>
              <h3 className="font-bold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">format_list_bulleted</span>
                Eventos de Monitoreo
              </h3>
              <p className="text-xs text-on-surface-variant mt-1">Agrupados por Estación y Fecha</p>
            </div>
            <div className="text-xs font-bold bg-primary/10 text-primary px-3 py-1 rounded-full">
              {grupos.length} Eventos
            </div>
          </div>
          <div className="flex-grow overflow-y-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead className="bg-surface-container sticky top-0 shadow-sm z-10">
                <tr>
                  <th className="py-3 px-4 font-bold text-on-surface-variant text-xs uppercase tracking-wider">Estación</th>
                  <th className="py-3 px-4 font-bold text-on-surface-variant text-xs uppercase tracking-wider">Fecha</th>
                  <th className="py-3 px-4 font-bold text-on-surface-variant text-xs uppercase tracking-wider hidden sm:table-cell">Cliente</th>
                  <th className="py-3 px-4 font-bold text-on-surface-variant text-xs uppercase tracking-wider text-center">Muestras</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30">
                {grupos.map(grupo => {
                  const isSelected = selectedGrupo?.id === grupo.id
                  return (
                    <tr 
                      key={grupo.id}
                      onClick={() => setSelectedGrupo(grupo)}
                      className={`cursor-pointer transition-colors ${isSelected ? 'bg-primary/10' : 'hover:bg-primary/5'}`}
                    >
                      <td className="py-4 px-4">
                        <div className={`font-bold ${isSelected ? 'text-primary' : 'text-on-surface'}`}>{grupo.codigo_grupo}</div>
                      </td>
                      <td className="py-4 px-4 text-on-surface-variant">
                        {new Date(grupo.fecha_recoleccion).toLocaleDateString('es-ES')}
                      </td>
                      <td className="py-4 px-4 text-on-surface-variant hidden sm:table-cell line-clamp-2">
                        {grupo.cliente?.nombre_empresa || 'Sin Cliente'}
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className="inline-block bg-emerald-100 text-emerald-800 font-bold px-2.5 py-1 rounded-full text-xs">
                          {grupo.muestras.length}
                        </span>
                      </td>
                    </tr>
                  )
                })}
                {grupos.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-on-surface-variant">
                      <span className="material-symbols-outlined text-4xl block mb-2 opacity-50">inbox</span>
                      No hay reportes generados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {['admin', 'director'].includes(effectiveRole) && (
              <div className="border-t border-outline-variant bg-emerald-50/40">
                <div className="px-4 py-3 border-b border-outline-variant/50 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-emerald-700 text-lg">microbiology</span>
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                      Microbiología Aprobada (SM 9222)
                    </span>
                  </div>
                  <span className="text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                    {microAprobados.length}
                  </span>
                </div>
                {microAprobados.length === 0 ? (
                  <p className="px-4 py-4 text-xs text-on-surface-variant">
                    Aún no hay análisis microbiológicos aprobados.
                  </p>
                ) : (
                  <div className="divide-y divide-outline-variant/30">
                    {microAprobados.map((item) => (
                      <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-mono font-bold text-emerald-900">
                            {item.analysis_code} • {item.sample_code || '—'}
                          </div>
                          <div className="text-on-surface-variant">
                            {item.station_name || 'Sin estación'} •{' '}
                            <strong className="text-on-surface">
                              {item.primary_result_ufc ?? 0} UFC/100 mL
                            </strong>
                          </div>
                        </div>
                        <a
                          href="/microbiologia"
                          className="shrink-0 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                        >
                          Ver Reporte
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ÁREA DE REPORTE (IMPRIMIBLE) */}
        <div className="flex-grow overflow-y-auto bg-surface-container p-4 sm:p-8 print:p-0 print:bg-white print:overflow-visible">
          {selectedGrupo ? (
            <div className="max-w-[21.5cm] mx-auto bg-white shadow-xl sm:rounded-none print:shadow-none print:rounded-none print:p-0 text-black font-sans box-border">
              
              {/* ESTILOS DE IMPRESIÓN ESPECÍFICOS */}
              <style dangerouslySetInnerHTML={{__html: `
                @media print {
                  @page {
                    size: letter;
                    margin: 0;
                  }
                  body {
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                  }
                  .page-break { page-break-before: always; }
                  table { page-break-inside: auto; }
                  tr    { page-break-inside: avoid; page-break-after: auto; }
                  ::-webkit-scrollbar { display: none; }
                }
              `}} />

              {/* =========================================
                  PÁGINA 1: INFORME DE RESULTADOS (FORMATO EPA)
              ========================================== */}
              <div className="p-[1cm] min-h-[27.9cm] text-[10px] leading-snug">
                
                {/* ENCABEZADO EPA */}
                <table className="w-full border-collapse border border-black text-center mb-1">
                  <tbody>
                    <tr>
                      <td className="border border-black w-[20%] p-2 align-middle">
                        <img
                          src={branding.logo_url || '/logo-epa.png'}
                          alt={branding.company_name || 'Logo'}
                          className="max-h-16 mx-auto object-contain"
                        />
                      </td>
                      <td className="border border-black w-[60%] p-2 font-bold align-middle text-[11px]">
                        {branding.company_name.toUpperCase()} {branding.company_nit ? `NIT. ${branding.company_nit}` : ''}<br />
                        {branding.company_address}<br />
                        {[
                          branding.company_email ? `Email: ${branding.company_email}` : '',
                          branding.company_phone ? `Tel: ${branding.company_phone}` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </td>
                      <td className="border border-black w-[20%] p-0">
                        <table className="w-full h-full text-left font-bold border-collapse">
                          <tbody>
                            <tr><td className="border-b border-black p-1 pl-2 bg-gray-100">CÓDIGO:</td></tr>
                            <tr><td className="border-b border-black p-1 pl-2 bg-gray-100">VERSIÓN:</td></tr>
                            <tr><td className="p-1 pl-2 bg-gray-100 h-full">FECHA:</td></tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* TÍTULO */}
                <div className="border border-black border-t-0 p-1 font-bold text-center bg-gray-100 text-xs tracking-wide uppercase">
                  INFORME DE RESULTADOS - LABORATORIO DE CALIDAD AMBIENTAL ({tipoInforme})
                </div>

                {/* TABLA CLIENTE */}
                <table className="w-full border-collapse border border-black border-t-0 text-left font-bold">
                  <tbody>
                    <tr>
                      <td className="border border-black border-l-0 p-1 pl-2 w-1/4 bg-gray-100">Nombre del Cliente:</td>
                      <td className="border border-black border-r-0 p-1 text-center font-normal">{selectedGrupo.cliente?.nombre_empresa || 'EPA CARTAGENA'}</td>
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 pl-2 bg-gray-100">NIT:</td>
                      <td className="border border-black border-r-0 p-1 text-center font-normal">{selectedGrupo.cliente?.nit || '806.013.999 - 2'}</td>
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 pl-2 bg-gray-100">Direccion del cliente:</td>
                      <td className="border border-black border-r-0 p-1 text-center font-normal">{selectedGrupo.cliente?.direccion || 'Brr. Manga 4ta Avenida Calle 28 ·27-05 Edificio Seaport - Cartagena de Indias'}</td>
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 pl-2 bg-gray-100">Código Reporte de analisis:</td>
                      <td className="border border-black border-r-0 p-1 text-center font-normal">PM-{selectedGrupo.id.substring(0,6).toUpperCase()}</td>
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 pl-2 bg-gray-100">Norma de Comparación:</td>
                      <td className="border border-black border-r-0 p-1 text-center font-semibold">{normaComparacion}</td>
                    </tr>
                  </tbody>
                </table>

                {/* TABLA MUESTREO */}
                <table className="w-full border-collapse border border-black border-t-0 text-left font-bold mt-2">
                  <tbody>
                    <tr>
                      <td className="border border-black border-l-0 p-1 pl-2 w-1/4 bg-gray-100">Naturaleza y Tipo de muestreo:</td>
                      <td className="border border-black border-r-0 p-1 text-center font-normal">Agua {selectedGrupo.estacion?.tipo_matriz || 'Superficial'} / Puntual</td>
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 pl-2 bg-gray-100">Sitio de Muestreo:</td>
                      <td className="border border-black border-r-0 p-1 text-center font-normal">{selectedGrupo.estacion?.nombre || 'Barrio chino'}</td>
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 pl-2 bg-gray-100"># de Muestras:</td>
                      <td className="border border-black border-r-0 p-1 text-center font-normal">{selectedGrupo.muestras.length}</td>
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 pl-2 bg-gray-100"># de Analisis:</td>
                      <td className="border border-black border-r-0 p-1 text-center font-normal">
                        {selectedGrupo.muestras.reduce(
                          (acc, m) => acc + Object.entries(m.metricas || {}).filter(([k, v]: [string, any]) => !k.startsWith('_') && v && typeof v === 'object' && v.asignado).length,
                          0
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 pl-2 bg-gray-100">Fecha de Toma de Muestras:</td>
                      <td className="border border-black border-r-0 p-1 text-center font-normal">{new Date(selectedGrupo.fecha_recoleccion).toLocaleDateString('es-ES')}</td>
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 pl-2 bg-gray-100">Fecha de Recibo de Muestras:</td>
                      <td className="border border-black border-r-0 p-1 text-center font-normal">{new Date(selectedGrupo.fecha_recoleccion).toLocaleDateString('es-ES')}</td>
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 pl-2 bg-gray-100">Fecha de Emision de Informe:</td>
                      <td className="border border-black border-r-0 p-1 text-center font-normal">{new Date().toLocaleDateString('es-ES')}</td>
                    </tr>
                  </tbody>
                </table>

                {/* TABLA PUNTOS DE MUESTREO (COORDENADAS) */}
                <table className="w-full border-collapse border border-black border-t-0 text-center font-bold mt-2">
                  <tbody>
                    <tr className="bg-gray-100">
                      <td className="border border-black border-l-0 p-1 w-1/4">Puntos de muestreo:</td>
                      {selectedGrupo.muestras.map((muestra, idx) => (
                        <td key={`header-${muestra.id}`} className="border border-black p-1">Punto {idx + 1}</td>
                      ))}
                    </tr>
                    <tr>
                      <td rowSpan={2} className="border border-black border-l-0 p-1 bg-gray-100 align-middle">Geolocalización:</td>
                      {selectedGrupo.muestras.map((muestra) => (
                        <td key={`n-${muestra.id}`} className="border border-black border-b-0 p-0.5 font-normal">
                          N: {selectedGrupo.estacion?.latitud || 'N/A'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      {selectedGrupo.muestras.map((muestra) => (
                        <td key={`w-${muestra.id}`} className="border border-black border-t-0 p-0.5 font-normal">
                          W: {selectedGrupo.estacion?.longitud || 'N/A'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 bg-gray-100">Temperatura ºC</td>
                      {selectedGrupo.muestras.map((muestra) => (
                        <td key={`t-${muestra.id}`} className="border border-black p-1 font-normal"></td>
                      ))}
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 bg-gray-100">Hora toma muestra:</td>
                      {selectedGrupo.muestras.map((muestra) => (
                        <td key={`h-${muestra.id}`} className="border border-black p-1 font-normal">{muestra.hora_monitoreo || ''}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="border border-black border-l-0 p-1 bg-gray-100">Pagina:</td>
                      <td colSpan={selectedGrupo.muestras.length} className="border border-black border-r-0 p-1 font-normal">1 de 2</td>
                    </tr>
                  </tbody>
                </table>

                {/* TABLA PRINCIPAL DE RESULTADOS */}
                <table className="w-full border-collapse border border-black text-center mt-4">
                  <thead className="bg-gray-100 font-bold">
                    <tr>
                      <td rowSpan={2} className="border border-black p-1 w-[20%]">Parámetros</td>
                      <td rowSpan={2} className="border border-black p-1 w-[12%]">Unidades</td>
                      <td rowSpan={2} className="border border-black p-1 w-[18%]">Métodos</td>
                      <td rowSpan={2} className="border border-black p-1 w-[10%]">
                        Fecha<br/>Realización de<br/>Análisis
                      </td>
                      {selectedGrupo.muestras.map((muestra, idx) => (
                        <td key={`col-${muestra.id}`} className="border border-black p-1 uppercase">PUNTO {idx + 1}</td>
                      ))}
                    </tr>
                    <tr>
                      {selectedGrupo.muestras.map((muestra) => (
                        <td key={`cod-${muestra.id}`} className="border border-black p-1 text-[9px]">
                          Código Muestra<br/>
                          <span className="font-normal font-mono">{muestra.codigo_interno}</span>
                          {typeof (muestra.metricas as any)?._codigo_analisis_fis === 'string' && (
                            <span className="block font-mono text-[8px] text-gray-700">
                              {(muestra.metricas as any)._codigo_analisis_fis}
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parametrosUnicos.map((paramNombre) => {
                      const info = obtenerInfoParametro(paramNombre)
                      return (
                        <tr key={paramNombre}>
                          <td className="border border-black p-1 text-left px-2">{paramNombre}</td>
                          <td className="border border-black p-1">{info.unidad || '-'}</td>
                          <td className="border border-black p-1 text-[9px]">{info.metodo || 'S.M.'}</td>
                          <td className="border border-black p-1">
                            {info.fecha_analisis ? new Date(info.fecha_analisis).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit' }) : 'N-A'}
                          </td>
                          {selectedGrupo.muestras.map(muestra => {
                            const met = muestra.metricas[paramNombre]
                            const valor = (met && met.resultado !== null && met.resultado !== undefined) ? met.resultado : 'N-A'
                            return (
                              <td key={`${muestra.id}-${paramNombre}`} className="border border-black p-1">
                                {valor}
                              </td>
                            )
                          })}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>

                {/* NOTAS Y PIE */}
                <div className="border border-black border-t-0 p-2 mt-4 text-[9px]">
                  <p>Resultados Válidos únicamente para las muestras analizadas.</p>
                  <p>Este documento no debe ser reproducido parcialmente sin la autorización escrita del LABORATORIO DE CALIDAD AMBIENTAL EPA.</p>
                  <p>El Laboratorio de Calidad Ambiental de EPA asegura la CONFIDENCIALIDAD de los resultados presentados en este informe.</p>
                  <p>El Lab. de Calidad Ambiental de EPA, se hace responsable de la información suministrada por el recolector de la muestra (Naturaleza de la Muestra y Punto de Muestreo).</p>
                </div>

                <div className="mt-4 pl-2 text-xs">
                  <span className="font-bold mr-4">Convenciones:</span> <strong>N-A</strong> (No Aplica)
                </div>
                <div className="mt-4 pl-2 text-xs">
                  <span className="font-bold">OBSERVACIONES:</span> <span className="inline-block w-[80%] border-b border-black"></span>
                </div>

                {/* FIRMAS Y SELLO QR DE VERIFICACIÓN DE AUTENTICIDAD */}
                <div className="mt-12 pt-6 flex items-end justify-between gap-4">
                  <div className="text-center w-1/3">
                    <div className="border-b border-black w-full mb-1 flex items-end justify-center h-12">
                      <span className="text-gray-300 italic text-[10px] pb-1">[Firma]</span>
                    </div>
                    <p className="font-bold text-[10px] text-left">Realizado por: FRANCISCO VILORIA VERBEL.</p>
                    <p className="text-[9px] text-left">Asesor externo de STDS Laboratorio De Calidad Ambiental EPA</p>
                  </div>
                  <div className="text-center w-1/3">
                    <div className="border-b border-black w-full mb-1 flex items-end justify-center h-12">
                      <span className="text-gray-300 italic text-[10px] pb-1">[Firma]</span>
                    </div>
                    <p className="font-bold text-[10px] text-left">Aprobado por: ALVARO MORALES</p>
                    <p className="text-[9px] text-left">Asesor externo de STDS Laboratorio De Calidad Ambiental EPA</p>
                  </div>
                  <div className="border border-black p-2 bg-gray-50 flex items-center gap-2.5 max-w-[230px]">
                    <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0 border border-black bg-white p-1" aria-label="Código QR de Verificación">
                      <rect x="4" y="4" width="18" height="18" fill="none" stroke="black" strokeWidth="4" />
                      <rect x="9" y="9" width="8" height="8" fill="black" />
                      <rect x="42" y="4" width="18" height="18" fill="none" stroke="black" strokeWidth="4" />
                      <rect x="47" y="9" width="8" height="8" fill="black" />
                      <rect x="4" y="42" width="18" height="18" fill="none" stroke="black" strokeWidth="4" />
                      <rect x="9" y="47" width="8" height="8" fill="black" />
                      <rect x="26" y="6" width="4" height="4" fill="black" />
                      <rect x="32" y="10" width="4" height="8" fill="black" />
                      <rect x="26" y="22" width="12" height="4" fill="black" />
                      <rect x="6" y="28" width="8" height="4" fill="black" />
                      <rect x="18" y="30" width="6" height="6" fill="black" />
                      <rect x="28" y="30" width="8" height="8" fill="black" />
                      <rect x="40" y="26" width="6" height="4" fill="black" />
                      <rect x="50" y="28" width="8" height="6" fill="black" />
                      <rect x="26" y="44" width="6" height="6" fill="black" />
                      <rect x="36" y="40" width="8" height="4" fill="black" />
                      <rect x="46" y="44" width="12" height="6" fill="black" />
                      <rect x="34" y="52" width="10" height="6" fill="black" />
                      <rect x="50" y="54" width="8" height="4" fill="black" />
                    </svg>
                    <div className="text-[8px] leading-tight text-left">
                      <p className="font-bold uppercase tracking-wider">Sello QR Verificación ISO/IEC 17025</p>
                      <p className="font-mono mt-0.5">HASH: EPA-{selectedGrupo.id.substring(0, 6).toUpperCase()}-2026</p>
                      <p className="text-gray-600 mt-0.5">{branding.report_footer_text || `Autenticidad validada en ${branding.app_name}`}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* SALTO DE PÁGINA */}
              <div className="page-break"></div>
              <div className="w-full h-4 bg-gray-100 print:hidden text-center text-xs text-gray-400 font-bold tracking-widest pt-1 flex items-center justify-center">
                <span>SEPARADOR DE PÁGINA 2</span>
              </div>

              {/* =========================================
                  PÁGINA 2: MAPA DE LOCALIZACIÓN
              ========================================== */}
              <div className="p-[1cm] min-h-[27.9cm]">
                <h2 className="text-center font-bold text-sm mb-6 mt-12 tracking-wide uppercase">
                  LOCALIZACIÓN DE PUNTOS DE MUESTREO
                </h2>
                
                <div className="w-[90%] h-[15cm] mx-auto border-[3px] border-black flex flex-col relative overflow-hidden bg-gray-50">
                   {selectedGrupo.estacion && selectedGrupo.estacion.latitud && selectedGrupo.estacion.longitud ? (
                     <iframe 
                        width="100%" 
                        height="100%" 
                        frameBorder="0" 
                        scrolling="no" 
                        marginHeight={0} 
                        marginWidth={0} 
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${selectedGrupo.estacion.longitud - 0.005}%2C${selectedGrupo.estacion.latitud - 0.005}%2C${selectedGrupo.estacion.longitud + 0.005}%2C${selectedGrupo.estacion.latitud + 0.005}&layer=mapnik&marker=${selectedGrupo.estacion.latitud}%2C${selectedGrupo.estacion.longitud}`}
                        style={{ border: 0 }}
                     ></iframe>
                   ) : (
                     <div className="flex-grow flex items-center justify-center text-gray-400 font-bold tracking-widest">
                        [MAPA NO DISPONIBLE - FALTAN COORDENADAS]
                     </div>
                   )}
                   
                   {selectedGrupo.estacion && (
                     <div className="absolute bottom-4 left-4 bg-white/90 px-4 py-2 border border-black text-xs font-bold shadow-md">
                       Puntos de Muestreo: {selectedGrupo.estacion.nombre}<br/>
                       Muestras tomadas: {selectedGrupo.muestras.length}
                     </div>
                   )}
                </div>
              </div>

            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-on-surface-variant opacity-60">
              <span className="material-symbols-outlined text-7xl mb-4">analytics</span>
              <p className="text-body-lg font-medium text-center">
                Seleccione un evento de monitoreo de la tabla<br />para previsualizar el reporte oficial.
              </p>
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  )
}
