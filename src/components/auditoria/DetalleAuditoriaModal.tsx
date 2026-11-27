'use client'

import React from 'react'

interface DetalleAuditoriaModalProps {
  isOpen: boolean
  onClose: () => void
  item: any
  tipo: 'decision' | 'eliminacion' | 'movimiento'
}

export default function DetalleAuditoriaModal({
  isOpen,
  onClose,
  item,
  tipo
}: DetalleAuditoriaModalProps) {
  if (!isOpen || !item) return null

  function handleImprimir() {
    const existingIframe = document.getElementById('expediente-print-iframe')
    if (existingIframe) existingIframe.remove()

    const iframe = document.createElement('iframe')
    iframe.id = 'expediente-print-iframe'
    iframe.style.position = 'fixed'
    iframe.style.right = '0'
    iframe.style.bottom = '0'
    iframe.style.width = '0'
    iframe.style.height = '0'
    iframe.style.border = '0'
    document.body.appendChild(iframe)

    const doc = iframe.contentWindow?.document
    if (!doc) return

    const idExpediente = item.id_monitoreo || item.registro_id || item.id || 'AUD'
    const fechaExpediente = new Date(item.created_at || item.fecha_eliminacion || item.fecha || Date.now()).toLocaleString('es-CO')
    const responsable = item.usuario_nombre || item.usuario_info?.nombre_completo || 'N/A'
    const rol = item.usuario_rol || item.usuario_info?.rol || 'N/A'
    const accion = item.accion || item.estado || 'REGISTRADO'
    const justificacion = item.detalles?.justificacion || item.motivo || item.proposito || ''
    const firma = item.firma_digital || ''
    const jsonSnapshot = JSON.stringify(item.detalles || item.datos_eliminados || {}, null, 2)

    const tipoTitulo = 
      tipo === 'decision' ? (item.accion?.includes('SESION') ? 'EXPEDIENTE DE AUDITORÍA DE SESIÓN' : 'EXPEDIENTE DE DECISIÓN DE DIRECCIÓN') :
      tipo === 'eliminacion' ? 'REGISTRO FORENSE DE ELIMINACIÓN CRÍTICA' :
      tipo === 'movimiento' ? 'DETALLE DE MOVIMIENTO DE CUSTODIA / KARDEX' :
      'EXPEDIENTE FORENSE DE AUDITORÍA'

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="utf-8">
        <title>Expediente_${idExpediente}</title>
        <style>
          @page { size: letter portrait; margin: 15mm 15mm; }
          * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body { font-family: Arial, sans-serif; color: #0f172a; margin: 0; padding: 10px; font-size: 11px; line-height: 1.4; }
          .header-box { border-bottom: 2px solid #059669; padding-bottom: 10px; margin-bottom: 14px; }
          .inst-title { font-size: 13px; font-weight: bold; text-transform: uppercase; color: #0f172a; margin: 0; }
          .inst-sub { font-size: 10px; color: #475569; margin: 2px 0 0 0; }
          .badge-doc { font-size: 9px; font-family: monospace; background: #f1f5f9; padding: 3px 6px; border: 1px solid #cbd5e1; border-radius: 4px; font-weight: bold; display: inline-block; margin-top: 4px; }
          .title-band { background: #0f172a; color: #ffffff; padding: 8px 12px; border-radius: 6px; font-weight: bold; font-size: 12px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; }
          .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
          .meta-table td { padding: 6px 8px; border: 1px solid #e2e8f0; font-size: 11px; vertical-align: top; }
          .meta-label { background: #f8fafc; font-weight: bold; color: #475569; width: 22%; font-size: 10px; text-transform: uppercase; }
          .box { border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px; margin-bottom: 12px; }
          .box-title { font-size: 10px; font-weight: bold; text-transform: uppercase; color: #475569; margin-bottom: 6px; }
          .hash-box { background: #0f172a; color: #34d399; font-family: monospace; font-size: 10px; padding: 8px 10px; border-radius: 6px; word-break: break-all; }
          .json-box { background: #0f172a; color: #a7f3d0; font-family: monospace; font-size: 9.5px; padding: 10px; border-radius: 6px; white-space: pre-wrap; word-break: break-all; max-height: 400px; overflow: hidden; }
          .footer-note { font-size: 9px; color: #64748b; border-top: 1px solid #cbd5e1; padding-top: 8px; margin-top: 16px; text-align: center; }
        </style>
      </head>
      <body>
        <div class="header-box">
          <table style="width:100%; border-collapse:collapse;">
            <tr>
              <td>
                <div class="inst-title">Establecimiento Público Ambiental — EPA Cartagena</div>
                <div class="inst-sub">Laboratorio de Calidad Ambiental • Sistema de Gestión de Calidad (ISO/IEC 17025:2017)</div>
                <span class="badge-doc">REGISTRO FORENSE NO REPUDIO: ${idExpediente}</span>
              </td>
              <td style="text-align:right; vertical-align:top;">
                <span style="font-size:10px; color:#475569; font-weight:bold;">Fecha de Emisión:</span><br>
                <span style="font-size:10px; font-family:monospace;">${new Date().toLocaleString('es-CO')}</span>
              </td>
            </tr>
          </table>
        </div>

        <div class="title-band">
          <span>${tipoTitulo}</span>
          <span style="font-size:10px; font-weight:normal;">Normativa ONAC / IDEAM</span>
        </div>

        <table class="meta-table">
          <tr>
            <td class="meta-label">Identificador</td>
            <td><strong>${idExpediente}</strong></td>
            <td class="meta-label">Fecha y Hora</td>
            <td>${fechaExpediente}</td>
          </tr>
          <tr>
            <td class="meta-label">Responsable</td>
            <td><strong>${responsable}</strong></td>
            <td class="meta-label">Rol en LIMS</td>
            <td style="text-transform:capitalize;">${rol}</td>
          </tr>
          <tr>
            <td class="meta-label">Acción / Estado</td>
            <td colspan="3"><strong style="color:#059669;">${accion}</strong></td>
          </tr>
        </table>

        ${justificacion ? `
          <div class="box" style="background:#fffbeb; border-color:#fde68a;">
            <div class="box-title" style="color:#92400e;">Justificación Técnica / Motivo Obligatorio:</div>
            <div style="font-style:italic; font-size:11px; color:#78350f;">"${justificacion}"</div>
          </div>
        ` : ''}

        ${firma ? `
          <div class="box" style="background:#0f172a; border-color:#1e293b;">
            <div class="box-title" style="color:#34d399;">Sello Digital Criptográfico SHA-256 (No Repudio):</div>
            <div class="hash-box">${firma}</div>
          </div>
        ` : ''}

        <div class="box" style="background:#0f172a; border-color:#1e293b;">
          <div class="box-title" style="color:#94a3b8;">Snapshot Forense de Datos (JSON Inmutable):</div>
          <div class="json-box">${jsonSnapshot}</div>
        </div>

        <div class="footer-note">
          Documento generado electrónicamente por el LIMS del Laboratorio de Calidad Ambiental EPA Cartagena. Trazabilidad garantizada bajo la norma ISO/IEC 17025:2017. Válido sin firma manuscrita mediante sello digital.
        </div>
      </body>
      </html>
    `

    doc.open()
    doc.write(htmlContent)
    doc.close()

    setTimeout(() => {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
    }, 400)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-outline-variant flex flex-col max-h-[90vh]">
        
        {/* ENCABEZADO */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0f172a] text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center text-primary shrink-0">
              <span className="material-symbols-outlined text-2xl text-primary">
                {tipo === 'decision' ? 'verified' : tipo === 'eliminacion' ? 'delete_forever' : 'inventory_2'}
              </span>
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-wide text-white">
                {tipo === 'decision' && (item.accion?.includes('SESION') ? 'Expediente de Auditoría de Sesión' : 'Expediente de Decisión de Dirección')}
                {tipo === 'eliminacion' && 'Registro Forense de Eliminación Crítica'}
                {tipo === 'movimiento' && 'Detalle de Movimiento de Custodia / Kardex'}
              </h3>
              <p className="text-xs text-slate-300">Trazabilidad ISO/IEC 17025:2017</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-all cursor-pointer"
            title="Cerrar modal"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* CONTENIDO */}
        <div className="p-6 overflow-y-auto space-y-6 text-sm text-slate-700 flex-1">
          
          {/* Identificación del registro */}
          <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Identificador</span>
              <p className="font-mono font-bold text-slate-900 text-sm">
                {item.id_monitoreo || item.registro_id || item.id}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Fecha y Hora</span>
              <p className="font-mono text-slate-700 text-xs">
                {new Date(item.created_at || item.fecha_eliminacion || item.fecha).toLocaleString('es-CO')}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Responsable</span>
              <p className="font-bold text-slate-900 text-xs">
                {item.usuario_nombre || item.usuario_info?.nombre_completo || 'N/A'}
              </p>
              <span className="text-[10px] text-slate-500 capitalize">
                Rol: {item.usuario_rol || item.usuario_info?.rol || 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-500 block">Acción / Estado</span>
              <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-bold uppercase bg-primary/10 text-primary border border-primary/20">
                {item.accion || item.estado || 'REGISTRADO'}
              </span>
            </div>
          </div>

          {/* Justificación o motivo */}
          {(item.detalles?.justificacion || item.motivo || item.proposito) && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <span className="text-[10px] font-bold uppercase text-amber-800 block mb-1">
                Justificación Técnica / Motivo Obligatorio:
              </span>
              <p className="text-slate-800 text-xs italic font-medium leading-relaxed">
                "{item.detalles?.justificacion || item.motivo || item.proposito}"
              </p>
            </div>
          )}

          {/* Sello de integridad criptográfica */}
          {item.firma_digital && (
            <div className="p-3.5 bg-[#0f172a] text-slate-200 rounded-xl font-mono text-[11px] border border-slate-800">
              <span className="text-[10px] font-bold uppercase text-primary block mb-1">
                Sello Digital Criptográfico (No Repudio):
              </span>
              <p className="break-all text-slate-200">{item.firma_digital}</p>
            </div>
          )}

          {/* Payload JSON de datos (Snapshot) */}
          {(item.detalles || item.datos_eliminados) && (
            <div>
              <span className="text-[11px] font-bold uppercase text-slate-600 block mb-2">
                Snapshot de Datos Forenses (JSON):
              </span>
              <pre className="bg-[#0f172a] text-emerald-400 p-4 rounded-2xl text-xs font-mono overflow-x-auto max-h-56 custom-scrollbar border border-slate-800">
                {JSON.stringify(item.detalles || item.datos_eliminados, null, 2)}
              </pre>
            </div>
          )}

        </div>

        {/* PIE */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleImprimir}
            className="px-5 py-2.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-sm active:scale-95 flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-base text-primary">print</span>
            Imprimir Expediente
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 bg-primary hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-primary/20 active:scale-95 flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-base">check_circle</span>
            Cerrar Expediente
          </button>
        </div>

      </div>
    </div>
  )
}
