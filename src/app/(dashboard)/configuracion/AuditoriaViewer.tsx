'use client'

import React, { useState } from 'react'

export default function AuditoriaViewer({ initialLogs }: { initialLogs: any[] }) {
  const [logs] = useState(initialLogs)
  const [selectedLog, setSelectedLog] = useState<any>(null)
  const [filtroTabla, setFiltroTabla] = useState<string>('TODAS')

  const tablasUnicas = Array.from(new Set(logs.map(l => l.tabla_afectada)))

  const logsFiltrados = logs.filter(l => 
    filtroTabla === 'TODAS' || l.tabla_afectada === filtroTabla
  )

  return (
    <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant overflow-hidden shadow-sm flex flex-col h-full">
      <div className="p-unit-md border-b border-outline-variant bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-unit-sm">
        <div className="flex items-center gap-2 text-primary">
          <span className="material-symbols-outlined text-[24px]">history</span>
          <h2 className="font-bold text-title-lg">Historial de Eliminaciones</h2>
        </div>
        
        <div className="flex items-center gap-unit-md">
          <span className="text-body-sm font-bold text-on-surface-variant uppercase tracking-wider">Filtrar por Módulo:</span>
          <select 
            value={filtroTabla}
            onChange={(e) => setFiltroTabla(e.target.value)}
            className="bg-white border border-outline-variant rounded-lg px-3 py-1.5 text-body-sm font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary cursor-pointer"
          >
            <option value="TODAS">TODOS LOS MÓDULOS</option>
            {tablasUnicas.map(t => (
              <option key={t} value={t}>{t.toUpperCase()}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-auto scrollbar-thin flex-grow">
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-container-low sticky top-0 z-10 shadow-sm">
            <tr>
              <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider">Fecha / Hora</th>
              <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider">Módulo Afectado</th>
              <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider">ID Registro</th>
              <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider">Eliminado por</th>
              <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider w-1/3">Motivo de Eliminación</th>
              <th className="py-4 px-5 text-label-md font-bold text-on-surface-variant uppercase tracking-wider text-right">Datos Originales</th>
            </tr>
          </thead>
          <tbody className="text-body-sm text-on-surface divide-y divide-outline-variant/20">
            {logsFiltrados.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-on-surface-variant">
                  No hay registros de eliminación para mostrar.
                </td>
              </tr>
            ) : (
              logsFiltrados.map((log) => (
                <tr key={log.id} className="hover:bg-surface-container-lowest/50 transition-colors">
                  <td className="py-4 px-5 whitespace-nowrap">
                    <span className="font-bold text-on-surface">{new Date(log.fecha_eliminacion).toLocaleDateString()}</span>
                    <div className="text-[11px] text-on-surface-variant mt-0.5">{new Date(log.fecha_eliminacion).toLocaleTimeString()}</div>
                  </td>
                  <td className="py-4 px-5 whitespace-nowrap">
                    <span className="bg-surface-container text-on-surface px-2.5 py-1 rounded-md text-xs font-bold border border-outline-variant uppercase">
                      {log.tabla_afectada}
                    </span>
                  </td>
                  <td className="py-4 px-5 font-mono text-xs">{log.registro_id}</td>
                  <td className="py-4 px-5">
                    <span className="font-bold text-on-surface">{log.usuario_info?.nombre}</span>
                    <div className="text-[11px] text-on-surface-variant uppercase mt-0.5">{log.usuario_info?.rol}</div>
                  </td>
                  <td className="py-4 px-5">
                    <div className="bg-error/5 border border-error/10 p-2 rounded-lg text-xs italic text-on-surface">
                      "{log.motivo}"
                    </div>
                  </td>
                  <td className="py-4 px-5 text-right whitespace-nowrap">
                    <button
                      onClick={() => setSelectedLog(log)}
                      className="inline-flex items-center gap-1.5 bg-primary/10 text-primary hover:bg-primary hover:text-on-primary border border-primary/20 hover:border-primary px-3 py-1.5 rounded-lg text-sm font-bold transition-all shadow-sm"
                    >
                      <span className="material-symbols-outlined text-[16px]">data_object</span>
                      Ver JSON
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL JSON VIEWER */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-unit-md animate-fade-in">
          <div className="bg-surface-container-lowest rounded-2xl max-w-3xl w-full border border-outline-variant overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
            <div className="p-unit-md bg-surface-container-low border-b border-outline-variant flex justify-between items-center">
              <div className="flex items-center gap-unit-sm">
                <span className="material-symbols-outlined text-primary">data_object</span>
                <h4 className="font-bold text-on-surface">Datos Originales (Respaldo)</h4>
              </div>
              <button 
                onClick={() => setSelectedLog(null)}
                className="p-1.5 text-on-surface-variant hover:bg-surface-container rounded-full cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            
            <div className="p-unit-md bg-surface-container-low/50 border-b border-outline-variant">
              <p className="text-sm text-on-surface-variant">
                <strong>Registro ID:</strong> <span className="font-mono text-xs">{selectedLog.registro_id}</span>
              </p>
            </div>

            <div className="p-unit-lg overflow-y-auto bg-[#1e1e1e] text-[#d4d4d4]">
              <pre className="text-xs font-mono whitespace-pre-wrap">
                {JSON.stringify(selectedLog.datos_eliminados, null, 2)}
              </pre>
            </div>

            <div className="p-unit-md bg-surface-container-low border-t border-outline-variant flex justify-end">
              <button 
                onClick={() => setSelectedLog(null)}
                className="bg-primary text-on-primary font-bold px-6 py-2 rounded-xl transition-all hover:bg-primary/90"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
