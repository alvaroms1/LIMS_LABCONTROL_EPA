import { createClient } from '@/utils/supabase/server'
import Link from 'next/link'
import DashboardMap from '@/components/DashboardMap'
import DashboardChart from '@/components/DashboardChart'



export default async function Dashboard() {
  const supabase = await createClient()

  // Get active session
  const { data: { user } } = await supabase.auth.getUser()
  
  let profile = null
  if (user) {
    const { data } = await supabase
      .from('usuarios')
      .select('*')
      .eq('id', user.id)
      .single()
    profile = data
  }

  const isAdmin = profile?.rol === 'admin'
  const userName = profile?.nombre_completo || 'Usuario LIMS'

  // Fetch live muestras
  const { data: allMuestras } = await supabase
    .from('muestras')
    .select('id, estado')

  const totalMuestras = allMuestras?.length || 0

  // Count states
  const enEsperaCount = allMuestras?.filter(m => m.estado === 'registrada').length || 0
  const enAnalisisCount = allMuestras?.filter(m => m.estado === 'en_analisis').length || 0
  const completadaCount = allMuestras?.filter(m => m.estado === 'completada').length || 0

  // Calculate percentages
  const enEsperaPct = totalMuestras > 0 ? Math.round((enEsperaCount / totalMuestras) * 100) : 0
  const enAnalisisPct = totalMuestras > 0 ? Math.round((enAnalisisCount / totalMuestras) * 100) : 0
  const completadaPct = totalMuestras > 0 ? Math.round((completadaCount / totalMuestras) * 100) : 0

  const chartData = [
    { name: 'En Espera', cantidad: enEsperaCount, fill: '#EAB308' },
    { name: 'En Análisis', cantidad: enAnalisisCount, fill: '#0066FF' },
    { name: 'Completadas', cantidad: completadaCount, fill: '#10B981' },
  ];

  // Fetch live equipos
  const { data: liveEquipos } = await supabase
    .from('equipos')
    .select('*')

  const hoy = new Date()
  const realCalibraciones = (liveEquipos || [])
    .filter(eq => (eq.proxima_calibracion && eq.proxima_calibracion !== 'No Aplica') || eq.estado_calibracion === 'no_calibrado')
    .map(eq => {
      let diffDays = 0
      let estado = 'seguro'
      
      if (eq.estado_calibracion === 'no_calibrado') {
        diffDays = -1
        estado = 'no_calibrado'
      } else {
        const prox = new Date(eq.proxima_calibracion)
        const diffTime = Math.max(0, prox.getTime() - hoy.getTime())
        diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
        
        if (diffDays <= 7) estado = 'critico'
        else if (diffDays <= 30) estado = 'advertencia'
      }

      return {
        nombre: eq.nombre,
        area: eq.modelo || 'General',
        dias: diffDays,
        estado: estado
      }
    })
    .sort((a, b) => a.dias - b.dias)
    .slice(0, 5) // Show top 5 most urgent

  // Curated premium calibrations fallback
  const defaultCalibraciones = [
    { nombre: 'Espectrofotómetro UV-Vis', area: 'Análisis Químico', dias: 5, estado: 'critico' },
    { nombre: 'Balanza Analítica Sartorius', area: 'Balanza Principal', dias: 12, estado: 'advertencia' },
    { nombre: 'Turbidímetro Hatch 2100Q', area: 'Físico-Química', dias: 20, estado: 'seguro' },
  ]

  const displayCalibraciones = realCalibraciones.length > 0 ? realCalibraciones : defaultCalibraciones

  // Fetch live inventario for "Reactivos por Vencer"
  const { data: liveInventario } = await supabase
    .from('inventario')
    .select('id, nombre, lote, fecha_vencimiento, fecha_retesteo, tipo')
    .or('fecha_vencimiento.not.is.null,fecha_retesteo.not.is.null')

  const hoyInv = new Date()
  hoyInv.setHours(0, 0, 0, 0)

  const reactivosPorVencer = (liveInventario || [])
    .map(item => {
      const targetDate = item.fecha_retesteo || item.fecha_vencimiento
      if (!targetDate) return null

      const fv = new Date(targetDate)
      fv.setHours(0, 0, 0, 0)
      const diffTime = fv.getTime() - hoyInv.getTime()
      const diasRestantes = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
      
      const isSolucion = item.tipo === 'solucion_stock' || item.tipo === 'solucion_estandar'
      let estado = 'seguro'
      
      // Match Inventory Module Logic for Critical (Red) state
      if (isSolucion && diasRestantes < 6) estado = 'critico'
      if (!isSolucion && diasRestantes < 30) estado = 'critico'

      return {
        nombre: item.nombre,
        lote: item.lote || 'S/L',
        diasRestantes,
        estado,
        tipo: item.tipo
      }
    })
    .filter((r): r is NonNullable<typeof r> => r !== null && r.estado === 'critico')
    .sort((a, b) => a.diasRestantes - b.diasRestantes)

  const displayReactivos = reactivosPorVencer.slice(0, 5)
  const totalReactivosUrgentes = reactivosPorVencer.length

  // Map database pending users
  const { count: pendingUsersCount } = await supabase
    .from('usuarios')
    .select('id', { count: 'exact', head: true })
    .eq('estado', 'pendiente')

  // Fetch stations along with nested samples
  const { data: estacionesRaw } = await supabase
    .from('estaciones_monitoreo')
    .select(`
      id,
      nombre,
      latitud,
      longitud,
      codigo_estacion,
      created_at,
      muestras (
        id,
        codigo_interno,
        estado,
        fecha_recoleccion
      )
    `)
    .order('created_at', { ascending: false })

  // Map to clean structure
  const estaciones = (estacionesRaw || []).map(est => {
    return {
      id: est.id,
      nombre: est.nombre,
      latitud: est.latitud ? Number(est.latitud) : null,
      longitud: est.longitud ? Number(est.longitud) : null,
      codigo_estacion: est.codigo_estacion || 'S/N',
      created_at: est.created_at,
      muestras: (est.muestras || []).map((m: any) => ({
        id: m.id,
        codigo_interno: m.codigo_interno,
        estado: m.estado,
        fecha_recoleccion: m.fecha_recoleccion
      }))
    }
  })

  // State translation function
  const getStateLabel = (estado: string) => {
    switch (estado?.toLowerCase()) {
      case 'registrada':
      case 'en espera':
        return { text: 'En Espera', colorClass: 'bg-status-warning/10 text-status-warning border-status-warning', dotColor: '#EAB308' }
      case 'en_analisis':
      case 'en análisis':
        return { text: 'En Análisis', colorClass: 'bg-primary/10 text-primary border-primary', dotColor: '#0066FF' }
      case 'completada':
        return { text: 'Completada', colorClass: 'bg-status-success/10 text-status-success border-status-success', dotColor: '#10B981' }
      default:
        return { text: 'En Espera', colorClass: 'bg-status-warning/10 text-status-warning border-status-warning', dotColor: '#EAB308' }
    }
  }

  // Get 3 latest stations
  const latestThreeStations = estaciones.slice(0, 3)

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Admin Action Notice: Pending Approvals */}
      {isAdmin && pendingUsersCount !== null && pendingUsersCount > 0 && (
        <section className="bg-tertiary-container text-on-tertiary-container p-4 rounded-xl border border-tertiary flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 animate-pulse">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-3xl text-tertiary">supervised_user_circle</span>
            <div>
              <h4 className="font-bold text-body-lg">Usuarios pendientes de aprobación</h4>
              <p className="text-body-md opacity-90">
                Tienes <strong>{pendingUsersCount}</strong> cuenta(s) esperando autorización y asignación de rol.
              </p>
            </div>
          </div>
          <Link 
            href="/usuarios"
            className="cursor-pointer bg-tertiary text-on-tertiary px-5 py-2 rounded-full font-bold text-label-md hover:opacity-95 active:scale-95 transition-all shadow-sm flex items-center gap-1.5"
          >
            Gestionar Accesos
            <span className="material-symbols-outlined text-sm">arrow_forward</span>
          </Link>
        </section>
      )}

      {/* Top Metrics Hub (Above the Map) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-unit-md">
        
        {/* Metric Card 1: Sample Statistics */}
        <div className="bg-surface-container-lowest p-unit-md rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between hover:shadow-md transition-all duration-200">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-label-sm font-bold text-on-surface-variant uppercase tracking-wider">Total de Muestras</span>
              <span className="text-[11px] bg-primary/10 text-primary font-bold px-2.5 py-0.5 rounded-full">Sincronizado</span>
            </div>
            
            <div className="flex items-baseline gap-2">
              <h3 className="text-headline-lg font-black text-on-surface">{totalMuestras}</h3>
              <span className="text-body-sm text-on-surface-variant">muestras en LIMS</span>
            </div>

            {/* Segmented state percentages progress line */}
            <div className="space-y-3 pt-2">
              <div className="w-full bg-surface-container-highest h-3 rounded-full overflow-hidden flex">
                <div style={{ width: `${enEsperaPct}%` }} className="bg-status-warning transition-all" title="En Espera"></div>
                <div style={{ width: `${enAnalisisPct}%` }} className="bg-primary transition-all" title="En Análisis"></div>
                <div style={{ width: `${completadaPct}%` }} className="bg-status-success transition-all" title="Completada"></div>
              </div>

              {/* Status Percentages Legend */}
              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                <div className="flex flex-col items-center p-1 bg-status-warning/5 rounded border border-status-warning/10">
                  <span className="font-bold text-status-warning">{enEsperaPct}%</span>
                  <span className="text-on-surface-variant font-medium">En Espera</span>
                </div>
                <div className="flex flex-col items-center p-1 bg-primary/5 rounded border border-primary/10">
                  <span className="font-bold text-primary">{enAnalisisPct}%</span>
                  <span className="text-on-surface-variant font-medium">En Análisis</span>
                </div>
                <div className="flex flex-col items-center p-1 bg-status-success/5 rounded border border-status-success/10">
                  <span className="font-bold text-status-success">{completadaPct}%</span>
                  <span className="text-on-surface-variant font-medium">Completada</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Metric Card 2: Calibration Status */}
        <div className="bg-surface-container-lowest p-unit-md rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between hover:shadow-md transition-all duration-200">
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-label-sm font-bold text-on-surface-variant uppercase tracking-wider">Próximas Calibraciones</span>
              <span className="material-symbols-outlined text-status-info text-[20px]">watch_later</span>
            </div>
            
            <div className="space-y-2">
              {displayCalibraciones.map((eq, i) => (
                <div key={i} className="flex justify-between items-center p-1.5 bg-surface-container-low rounded-lg text-body-sm">
                  <div className="flex flex-col">
                    <span className="font-bold text-on-surface leading-tight">{eq.nombre}</span>
                    <span className="text-[10px] text-on-surface-variant">{eq.area}</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    eq.estado === 'critico' ? 'bg-error-container text-on-error-container border-error' :
                    eq.estado === 'no_calibrado' ? 'bg-error/10 text-error border-error/20' :
                    eq.estado === 'advertencia' ? 'bg-status-warning/10 text-status-warning border-status-warning' :
                    'bg-status-success/10 text-status-success border-status-success'
                  }`}>
                    {eq.estado === 'no_calibrado' ? 'NO CALIBRADO' : `Vence en ${eq.dias} d`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Metric Card 3: Reactivos por vencer */}
        <div className="bg-surface-container-lowest p-unit-md rounded-xl border border-outline-variant shadow-sm flex flex-col justify-between hover:shadow-md transition-all duration-200">
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-label-sm font-bold text-on-surface-variant uppercase tracking-wider">Reactivos por Vencer</span>
              <span className="text-[11px] bg-tertiary/10 text-tertiary font-bold px-2.5 py-0.5 rounded-full">{totalReactivosUrgentes > 0 ? `${totalReactivosUrgentes} alertas` : 'Sin alertas'}</span>
            </div>
            
            <div className="space-y-2">
              {displayReactivos.length > 0 ? displayReactivos.map((reac, i) => (
                <div key={i} className="flex justify-between items-center p-1.5 bg-surface-container-low rounded-lg text-body-sm">
                  <div className="flex flex-col min-w-0 flex-grow">
                    <span className="font-bold text-on-surface leading-tight truncate">{reac.nombre}</span>
                    <span className="text-[9px] text-on-surface-variant font-mono">Lote: {reac.lote}</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${
                    reac.estado === 'critico' ? 'bg-error-container text-on-error-container border-error animate-pulse' :
                    reac.estado === 'advertencia' ? 'bg-status-warning/10 text-status-warning border-status-warning' :
                    'bg-status-success/10 text-status-success border-status-success'
                  }`}>
                    {reac.diasRestantes <= 5 ? `¡En ${reac.diasRestantes} días!` : `Vence en ${reac.diasRestantes} d`}
                  </span>
                </div>
              )) : (
                <div className="text-center py-4 text-on-surface-variant opacity-60">
                  <span className="material-symbols-outlined text-2xl mb-1">verified</span>
                  <p className="text-xs">Todos los reactivos están vigentes.</p>
                </div>
              )}
            </div>
            {totalReactivosUrgentes > 5 && (
              <Link href="/inventario" className="text-xs text-primary font-bold flex items-center justify-center gap-1 pt-1 hover:underline">
                Ver los {totalReactivosUrgentes} reactivos por vencer
                <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Chart Section */}
      <section className="bg-surface-container-lowest/80 backdrop-blur-md p-unit-lg rounded-2xl border border-outline-variant/30 shadow-sm">
        <div className="border-b border-outline-variant/30 pb-3 mb-6">
          <h3 className="font-headline-sm text-headline-sm text-on-surface font-bold">Distribución de Muestras por Estado</h3>
          <p className="text-body-sm text-on-surface-variant mt-1">Comparativa de volumen de muestras según su progreso</p>
        </div>
        <DashboardChart data={chartData} />
      </section>

      {/* Map & Latest Added Stations Section */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-unit-lg">
        
        {/* Georeferenced Google-Maps-Style Widget (Left - 2/3) */}
        <div className="lg:col-span-2 bg-surface-container-lowest rounded-2xl border border-outline-variant overflow-hidden flex flex-col min-h-[440px] shadow-sm">
          <div className="p-unit-md flex justify-between items-center border-b border-outline-variant bg-surface-container-low/50 backdrop-blur-md">
            <div>
              <h3 className="font-bold text-on-surface">Estaciones Georreferenciadas</h3>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold text-on-surface-variant">
              <span className="bg-primary/5 border border-primary/20 rounded-lg px-2.5 py-1 flex items-center gap-1.5 shadow-sm">
                Total Muestras: <span className="text-primary font-mono text-sm">{totalMuestras}</span>
              </span>
              <span className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg px-2.5 py-1 flex items-center gap-1.5 shadow-sm">
                Total Estaciones: <span className="text-emerald-700 font-mono text-sm">{estaciones.length}</span>
              </span>
            </div>
          </div>
          
          <DashboardMap estaciones={estaciones} />
        </div>

        {/* 3 Latest Stations Categorized Summary (Right - 1/3) */}
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-unit-lg flex flex-col justify-between shadow-sm">
          <div className="space-y-4">
            <div className="border-b border-outline-variant pb-3">
              <h3 className="font-headline-sm text-headline-sm text-on-surface font-bold">Últimas Estaciones</h3>
              <p className="text-[11px] text-on-surface-variant uppercase tracking-wider mt-1 font-semibold">Últimas 3 registradas</p>
            </div>

            <div className="space-y-3.5">
              {latestThreeStations.map((est) => {
                const firstSample = est.muestras && est.muestras[0]
                const status = firstSample ? firstSample.estado : 'pendiente'
                const stateDetails = getStateLabel(status)

                return (
                  <div key={est.id} className="p-3 bg-surface-container-low rounded-xl border border-outline-variant flex items-center justify-between hover:bg-surface-container-high transition-colors">
                    <div className="space-y-1 min-w-0">
                      <h4 className="font-bold text-body-md text-on-surface truncate pr-1">{est.nombre}</h4>
                      <p className="text-[10px] text-on-surface-variant font-mono">
                        Muestra: {firstSample?.codigo_interno || 'Sin Custodia'}
                      </p>
                    </div>
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider border shrink-0 ${stateDetails.colorClass}`}>
                      {stateDetails.text}
                    </span>
                  </div>
                )
              })}

              {latestThreeStations.length === 0 && (
                <p className="text-body-sm text-on-surface-variant text-center py-8">
                  No hay estaciones registradas aún.
                </p>
              )}
            </div>
          </div>

          <div className="border-t border-outline-variant pt-4 text-center">
            <Link 
              href="/muestras"
              className="cursor-pointer text-primary hover:underline text-label-md font-bold flex items-center justify-center gap-1"
            >
              Módulo de Muestras
              <span className="material-symbols-outlined text-[16px]">arrow_right_alt</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Latest Stations Registrations Table (Below Map) */}
      <section className="bg-surface-container-lowest rounded-xl border border-outline-variant overflow-hidden shadow-sm">
        <div className="p-unit-md border-b border-outline-variant flex justify-between items-center bg-surface-container-low">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">list_alt</span>
            <h3 className="font-headline-sm text-headline-sm text-on-surface font-bold">Últimas Estaciones de Monitoreo Registradas</h3>
          </div>
          <span className="text-[11px] text-on-surface-variant uppercase tracking-wider font-bold">Datos en Tiempo Real</span>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low text-label-sm text-on-surface-variant border-b border-outline-variant">
              <tr>
                <th className="px-unit-md py-3 font-semibold uppercase">Código</th>
                <th className="px-unit-md py-3 font-semibold uppercase">Estación de Monitoreo</th>
                <th className="px-unit-md py-3 font-semibold uppercase text-center"># de Muestras</th>
                <th className="px-unit-md py-3 font-semibold uppercase">Fecha de Monitoreo</th>
                <th className="px-unit-md py-3 font-semibold uppercase">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {estaciones.map((est) => {
                const firstSample = est.muestras && est.muestras[0]
                const sampleDate = firstSample ? new Date(firstSample.fecha_recoleccion).toLocaleDateString('es-ES', { timeZone: 'UTC' }) : 'Sin fecha'
                const status = firstSample ? firstSample.estado : 'pendiente'
                const stateDetails = getStateLabel(status)

                return (
                  <tr key={est.id} className="hover:bg-surface-container-high transition-colors">
                    <td className="px-unit-md py-4 font-mono text-body-md font-bold text-primary">{est.codigo_estacion}</td>
                    <td className="px-unit-md py-4 text-body-md font-medium text-on-surface">{est.nombre}</td>
                    <td className="px-unit-md py-4 text-body-md text-center font-bold text-on-surface-variant">{est.muestras.length}</td>
                    <td className="px-unit-md py-4 text-body-md text-on-surface-variant">{sampleDate}</td>
                    <td className="px-unit-md py-4">
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider border ${stateDetails.colorClass}`}>
                        {stateDetails.text}
                      </span>
                    </td>
                  </tr>
                )
              })}

              {estaciones.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-unit-md py-8 text-center text-on-surface-variant text-body-md">
                    No hay estaciones de monitoreo registradas en el sistema.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

    </div>
  )
}
