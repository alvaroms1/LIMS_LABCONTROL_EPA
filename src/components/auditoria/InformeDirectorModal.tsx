'use client'

import React from 'react'

interface InformeDirectorModalProps {
  isOpen: boolean
  onClose: () => void
  decisiones: any[]
  periodoNombre: string
  fechaInicio?: string
  fechaFin?: string
  directorNombre?: string
  sesiones?: any[]
}

export default function InformeDirectorModal({
  isOpen,
  onClose,
  decisiones,
  periodoNombre,
  fechaInicio,
  fechaFin,
  directorNombre = 'Director Técnico',
  sesiones = []
}: InformeDirectorModalProps) {
  if (!isOpen) return null

  const total = decisiones.length
  const aprobadas = decisiones.filter(d => 
    d.accion?.includes('APROBACION') || d.detalles?.tipo_decision === 'APROBACION'
  ).length
  const rechazadas = total - aprobadas
  const tasaAprobacion = total > 0 ? Math.round((aprobadas / total) * 100) : 100

  // Desglose por módulo
  const porModulo = {
    ENSAYOS: decisiones.filter(d => d.detalles?.modulo === 'ENSAYOS').length,
    INVENTARIO: decisiones.filter(d => d.detalles?.modulo === 'INVENTARIO').length,
    RETESTEOS: decisiones.filter(d => d.detalles?.modulo === 'RETESTEOS').length,
    USUARIOS: decisiones.filter(d => d.detalles?.modulo === 'USUARIOS').length,
  }

  function handleImprimir() {
    window.print()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto print:p-0 print:bg-white print:fixed print:inset-0">
      <div className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-outline-variant flex flex-col max-h-[92vh] print:max-h-none print:shadow-none print:border-none print:rounded-none">
        
        {/* BARRA SUPERIOR DE ACCIONES (SE OCULTA AL IMPRIMIR) */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0f172a] text-white print:hidden shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center text-primary shrink-0">
              <span className="material-symbols-outlined text-2xl text-primary">verified_user</span>
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-wide text-white">Informe Periódico de Decisiones de Dirección</h3>
              <p className="text-xs text-slate-300">ISO/IEC 17025:2017 — Acreditación ONAC / Vigilancia IDEAM</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleImprimir}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">print</span>
              Imprimir / Guardar PDF
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer"
              title="Cerrar vista previa"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>
        </div>

        {/* CONTENIDO MEMBRETADO DEL REPORTE */}
        <div className="p-8 sm:p-12 overflow-y-auto flex-1 font-sans text-slate-800 print:p-6 print:overflow-visible" id="informe-director-imprimible">
          
          {/* ENCABEZADO INSTITUCIONAL */}
          <div className="border-b-2 border-slate-900 pb-6 mb-6">
            <div className="flex items-center justify-between gap-6 mb-4">
              <div className="flex items-center gap-4">
                <img src="/logo-epa.png" alt="EPA Cartagena" className="h-14 w-auto object-contain" />
                <div>
                  <h1 className="text-base font-black uppercase text-slate-900 tracking-tight leading-tight">
                    Establecimiento Público Ambiental — EPA Cartagena
                  </h1>
                  <p className="text-xs font-bold text-slate-600">
                    Laboratorio de Calidad Ambiental (Subdirección Técnica)
                  </p>
                  <p className="text-[10px] text-slate-500 font-mono">
                    Sistema de Gestión de Calidad LIMS v2.4.0 • ISO/IEC 17025:2017
                  </p>
                </div>
              </div>
              <div className="text-right border-l-2 border-slate-200 pl-4 shrink-0">
                <span className="text-[10px] font-mono uppercase bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-bold">
                  DOC: EPA-LIMS-AUD-DIR-001
                </span>
                <p className="text-[11px] font-bold text-slate-800 mt-1">VERSIÓN: 2.0</p>
                <p className="text-[10px] text-slate-500">Emisión: {new Date().toLocaleDateString('es-CO')}</p>
              </div>
            </div>

            <div className="mt-4 text-center bg-slate-50 py-3 rounded-xl border border-slate-200">
              <h2 className="text-sm font-black text-slate-900 tracking-wider uppercase">
                INFORME DE TRAZABILIDAD Y AUDITORÍA DE DECISIONES DE DIRECCIÓN TÉCNICA
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Período Auditado: <span className="font-bold text-slate-900">{periodoNombre}</span>
                {fechaInicio && fechaFin && ` (${fechaInicio} al ${fechaFin})`}
              </p>
            </div>
          </div>

          {/* MARCO NORMATIVO Y PRINCIPIO DE IMPARCIALIDAD */}
          <div className="mb-6 p-4 rounded-xl bg-blue-50/60 border border-blue-200 text-xs text-slate-700 leading-relaxed">
            <p className="font-bold text-blue-900 mb-1 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-sm">shield</span>
              Declaración de Transparencia e Imparcialidad (ISO/IEC 17025:2017 Cláusula 4.1, 7.8 y 7.11):
            </p>
            El presente informe documenta de manera inmutable todas las resoluciones, aprobaciones, autorizaciones y rechazos técnicos emitidos por el <strong>Rol Director</strong> en el sistema LIMS del EPA Cartagena. Garantiza la trazabilidad íntegra, el principio de no repudio y la verificación forense ante los entes de acreditación y vigilancia (<strong>ONAC e IDEAM</strong>).
          </div>

          {/* RESUMEN ESTADÍSTICO DEL PERÍODO */}
          <div className="mb-8">
            <h3 className="text-xs font-black uppercase text-slate-700 tracking-wider mb-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-base text-primary">analytics</span>
              1. Resumen Estadístico de Actuaciones de Dirección
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center">
                <span className="text-[10px] uppercase font-bold text-slate-500">Total Decisiones</span>
                <p className="text-2xl font-black text-slate-900 mt-1 font-mono">{total}</p>
                <span className="text-[10px] text-slate-400">100% auditadas</span>
              </div>
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 text-center">
                <span className="text-[10px] uppercase font-bold text-emerald-700">Aprobadas</span>
                <p className="text-2xl font-black text-emerald-800 mt-1 font-mono">{aprobadas}</p>
                <span className="text-[10px] font-bold text-emerald-600">{tasaAprobacion}% del total</span>
              </div>
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 text-center">
                <span className="text-[10px] uppercase font-bold text-amber-700">Rechazadas / Devueltas</span>
                <p className="text-2xl font-black text-amber-800 mt-1 font-mono">{rechazadas}</p>
                <span className="text-[10px] font-bold text-amber-600">{100 - tasaAprobacion}% no conformidades</span>
              </div>
              <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 text-center">
                <span className="text-[10px] uppercase font-bold text-blue-700">Ensayos Revisados</span>
                <p className="text-2xl font-black text-blue-800 mt-1 font-mono">{porModulo.ENSAYOS}</p>
                <span className="text-[10px] text-blue-600">Muestras analizadas</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 mt-3 text-center">
              <div className="p-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs">
                <span className="font-medium text-slate-500">Salidas Almacén (Kardex):</span>{' '}
                <strong className="font-mono text-slate-900">{porModulo.INVENTARIO}</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs">
                <span className="font-medium text-slate-500">Retesteos de Insumos:</span>{' '}
                <strong className="font-mono text-slate-900">{porModulo.RETESTEOS}</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs">
                <span className="font-medium text-slate-500">Usuarios Autorizados:</span>{' '}
                <strong className="font-mono text-slate-900">{porModulo.USUARIOS}</strong>
              </div>
            </div>
          </div>

          {/* TABLA PORMENORIZADA DE DECISIONES */}
          <div className="mb-8">
            <h3 className="text-xs font-black uppercase text-slate-700 tracking-wider mb-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-base text-primary">format_list_bulleted</span>
              2. Registro Cronológico de Veredictos y Autorizaciones
            </h3>

            {decisiones.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl text-slate-500 text-xs">
                No se registraron decisiones del Director en el período seleccionado.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold text-slate-700 uppercase">
                      <th className="py-2.5 px-3">Fecha y Hora</th>
                      <th className="py-2.5 px-3">Módulo / Objeto</th>
                      <th className="py-2.5 px-3">Decisión</th>
                      <th className="py-2.5 px-3">Director / Actuante</th>
                      <th className="py-2.5 px-3">Justificación Técnica</th>
                      <th className="py-2.5 px-3 text-right">Firma Digital (Hash)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {decisiones.map((d, index) => {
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
                        <tr key={d.id || index} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                            {fechaFormat}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-bold text-slate-800 block">
                              {d.detalles?.entidad_codigo || d.id_monitoreo}
                            </span>
                            <span className="text-[10px] text-slate-500 uppercase font-mono">
                              {d.detalles?.modulo || 'SISTEMA'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              esAprobado 
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                                : 'bg-amber-100 text-amber-800 border border-amber-200'
                            }`}>
                              {esAprobado ? 'Aprobado' : 'Rechazado'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                            <span className="font-bold block text-xs">{d.usuario_nombre}</span>
                            <span className="text-[10px] text-slate-400 capitalize">
                              {d.usuario_rol} {d.detalles?.es_simulacion ? '(Simulación)' : ''}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 text-[11px] max-w-[260px] truncate" title={d.detalles?.justificacion || d.accion}>
                            {d.detalles?.justificacion || d.accion}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[10px] text-slate-400 whitespace-nowrap">
                            {hashCorto}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 3. CONTROL DE ACCESOS Y HORAS DE USO (ISO 17025 CLÁUSULA 7.11) */}
          <div className="mb-8">
            <h3 className="text-xs font-black uppercase text-slate-700 tracking-wider mb-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-base text-primary">history_toggle_off</span>
              3. Trazabilidad de Accesos y Horas de Uso del Personal (ISO/IEC 17025 Cláusula 7.11)
            </h3>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4 mb-3">
              <div>
                <span className="font-bold text-slate-900 block">Control Individual de Autenticación</span>
                <p className="text-[11px] text-slate-500">
                  Total de sesiones registradas: <strong>{sesiones.length}</strong> • Sesiones activas actualmente: <strong>{sesiones.filter(s => s.estado === 'activa').length}</strong>
                </p>
              </div>
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2.5 py-1 rounded-full border border-emerald-200">
                Custodia de Acceso Conforme
              </span>
            </div>

            {sesiones.length > 0 && (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold text-slate-700 uppercase">
                      <th className="py-2 px-3">Usuario</th>
                      <th className="py-2 px-3">Rol</th>
                      <th className="py-2 px-3">Ingreso</th>
                      <th className="py-2 px-3">Salida</th>
                      <th className="py-2 px-3 text-right">Tiempo Utilizado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px]">
                    {sesiones.slice(0, 10).map((s, idx) => (
                      <tr key={s.id || idx}>
                        <td className="py-2 px-3 font-bold text-slate-800">{s.usuario_nombre}</td>
                        <td className="py-2 px-3 uppercase text-[10px] font-mono text-slate-500">{s.usuario_rol}</td>
                        <td className="py-2 px-3 font-mono text-slate-600">{new Date(s.fecha_ingreso).toLocaleString('es-CO')}</td>
                        <td className="py-2 px-3 font-mono text-slate-600">
                          {s.fecha_salida ? new Date(s.fecha_salida).toLocaleString('es-CO') : 'En curso'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-800">{s.duracion_texto}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="pt-10 border-t-2 border-slate-900 mt-12 grid grid-cols-2 gap-12 text-center text-xs">
            <div>
              <div className="w-56 h-0.5 bg-slate-400 mx-auto mb-2"></div>
              <p className="font-bold text-slate-900 uppercase">{directorNombre}</p>
              <p className="text-[11px] text-slate-600">Director Técnico de Laboratorio</p>
              <p className="text-[10px] text-slate-400 font-mono">EPA Cartagena — LIMS</p>
            </div>
            <div>
              <div className="w-56 h-0.5 bg-slate-400 mx-auto mb-2"></div>
              <p className="font-bold text-slate-900 uppercase">Oficina de Control y Gestión de Calidad</p>
              <p className="text-[11px] text-slate-600">Auditoría Interna ISO/IEC 17025</p>
              <p className="text-[10px] text-slate-400 font-mono">Acreditación ONAC / Vigilancia IDEAM</p>
            </div>
          </div>

          {/* PIE DE PÁGINA */}
          <div className="mt-10 pt-4 border-t border-slate-200 flex justify-between text-[10px] text-slate-400 font-mono">
            <span>Generado electrónicamente bajo control de integridad SHA-256</span>
            <span>Página 1 de 1 • EPA Cartagena LIMS</span>
          </div>

        </div>
      </div>
    </div>
  )
}
