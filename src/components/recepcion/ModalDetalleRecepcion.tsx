"use client";

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface Muestra {
  id: string;
  codigo_interno: string;
  nombre_muestra?: string | null;
  estado: string;
  metricas?: Record<string, any>;
  id_monitoreo?: string | null;
  fecha_recoleccion?: string;
  hora_monitoreo?: string | null;
  estaciones_monitoreo?: { 
    id?: string;
    nombre: string; 
    tipo_matriz: string; 
    latitud?: number | null; 
    longitud?: number | null;
    codigo_estacion?: string | null;
  } | null;
  solicitudes_servicio?: { 
    radicado: string; 
    tipo_solicitud?: string; 
    detalles?: any; 
    clientes?: { nombre_empresa: string; nit?: string } | null;
  } | null;
  responsable_muestreo?: { 
    id?: string;
    nombre_completo: string; 
    rol?: string | null;
  } | null;
  usuarios?: { 
    id?: string;
    nombre_completo: string; 
    rol?: string | null;
  } | null;
}

interface ModalDetalleRecepcionProps {
  isOpen: boolean;
  onClose: () => void;
  muestra: Muestra | null;
}

export default function ModalDetalleRecepcion({
  isOpen,
  onClose,
  muestra
}: ModalDetalleRecepcionProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !muestra || !mounted) return null;

  const rec = muestra.metricas?.recepcion || {};
  const envasesRequeridos = muestra.metricas?.envases_requeridos || [];

  const nombreCliente = muestra.solicitudes_servicio?.clientes?.nombre_empresa 
    || muestra.solicitudes_servicio?.detalles?.cliente_interno 
    || 'EPA Cartagena';

  const nitCliente = muestra.solicitudes_servicio?.clientes?.nit || 'N/A';
  const esRechazada = muestra.estado === 'rechazada' || rec.veredicto === 'rechazada';
  const codigoVisible = esRechazada ? '[SIN CÓDIGO ASIGNADO]' : muestra.codigo_interno;
  const rolMuestreador = (muestra.responsable_muestreo?.rol || 'ANALISTA').toUpperCase();

  // Función para generar e imprimir exclusivamente el comprobante en un iframe aislado
  const handleImprimirAislado = (esPdf = false) => {
    const existingIframe = document.getElementById('comprobante-print-iframe');
    if (existingIframe) {
      existingIframe.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'comprobante-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    const docTitle = `Comprobante_Recepcion_${esRechazada ? 'RECHAZADA' : muestra.codigo_interno}_${muestra.id_monitoreo || 'EPA'}`;

    const fechaFormateada = muestra.fecha_recoleccion 
      ? new Date(muestra.fecha_recoleccion).toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' })
      : 'N/A';

    const fechaRecFormateada = rec.fechaRecepcion
      ? new Date(rec.fechaRecepcion).toLocaleString('es-CO')
      : new Date().toLocaleString('es-CO');

    const envasesHtml = envasesRequeridos.length > 0
      ? envasesRequeridos.map((e: any) => `
        <span style="display:inline-block; margin: 3px 6px 3px 0; padding: 3px 8px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 11px;">
          <strong>${e.cantidad}x</strong> ${e.tipoEnvase} <em style="color:#64748b;">(${e.preservacion})</em>
        </span>
      `).join('')
      : '<span style="color:#64748b; font-style:italic;">No se especificaron envases programados</span>';

    const veredictoTexto = rec.veredicto === 'aceptada' 
      ? 'MUESTRA CONFORME - ACEPTADA PARA ENSAYO'
      : rec.veredicto === 'aceptada_con_desviacion'
      ? 'ACEPTADA CON DESVIACIÓN / OBSERVACIONES'
      : esRechazada
      ? 'MUESTRA RECHAZADA - NO APTA PARA ENSAYO'
      : 'RECEPCIÓN REGISTRADA';

    const veredictoColor = rec.veredicto === 'aceptada'
      ? '#059669'
      : rec.veredicto === 'aceptada_con_desviacion'
      ? '#d97706'
      : '#dc2626';

    const veredictoBg = rec.veredicto === 'aceptada'
      ? '#ecfdf5'
      : rec.veredicto === 'aceptada_con_desviacion'
      ? '#fffbeb'
      : '#fef2f2';

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="utf-8">
        <title>${docTitle}</title>
        <style>
          @page {
            size: letter portrait;
            margin: 12mm 15mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 10px;
            font-size: 11px;
            line-height: 1.35;
          }
          .header-table {
            width: 100%;
            border-collapse: collapse;
            border-bottom: 2px solid #059669;
            padding-bottom: 8px;
            margin-bottom: 12px;
          }
          .title-epa {
            font-size: 13px;
            font-weight: bold;
            color: #059669;
            text-transform: uppercase;
          }
          .subtitle-epa {
            font-size: 10px;
            color: #475569;
          }
          .doc-name {
            font-size: 13px;
            font-weight: 800;
            text-align: right;
            color: #0f172a;
            text-transform: uppercase;
          }
          .norma-badge {
            font-size: 9px;
            font-weight: bold;
            color: #059669;
            background: #d1fae5;
            padding: 2px 6px;
            border-radius: 4px;
            display: inline-block;
            margin-top: 2px;
          }
          .veredicto-box {
            background-color: ${veredictoBg};
            border: 1.5px solid ${veredictoColor};
            color: ${veredictoColor};
            padding: 8px 12px;
            border-radius: 6px;
            margin-bottom: 12px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .veredicto-title {
            font-size: 12px;
            font-weight: 900;
            letter-spacing: 0.5px;
          }
          .section-title {
            font-size: 10px;
            font-weight: bold;
            text-transform: uppercase;
            color: #334155;
            background: #f1f5f9;
            padding: 4px 8px;
            border-left: 3px solid #059669;
            margin-top: 10px;
            margin-bottom: 6px;
          }
          table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 8px;
          }
          table.data-table td {
            padding: 4px 6px;
            vertical-align: top;
            border-bottom: 1px solid #e2e8f0;
          }
          table.data-table td.label {
            width: 25%;
            font-weight: bold;
            color: #475569;
            font-size: 10px;
            text-transform: uppercase;
          }
          table.data-table td.value {
            width: 75%;
            color: #0f172a;
          }
          .grid-2 {
            display: table;
            width: 100%;
            margin-bottom: 8px;
          }
          .grid-col {
            display: table-cell;
            width: 50%;
            vertical-align: top;
            padding-right: 8px;
          }
          .grid-col:last-child {
            padding-right: 0;
            padding-left: 8px;
          }
          .kpi-table {
            width: 100%;
            border-collapse: collapse;
            border: 1px solid #cbd5e1;
            margin-bottom: 8px;
          }
          .kpi-table th {
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            padding: 5px;
            font-size: 9px;
            text-transform: uppercase;
            color: #475569;
            text-align: left;
          }
          .kpi-table td {
            border: 1px solid #cbd5e1;
            padding: 5px 6px;
            font-size: 10px;
          }
          .obs-box {
            background: #fffbeb;
            border: 1px solid #fde68a;
            padding: 8px 10px;
            border-radius: 4px;
            color: #92400e;
            font-size: 10px;
            margin-bottom: 12px;
          }
          .signatures {
            margin-top: 24px;
            width: 100%;
            border-collapse: collapse;
          }
          .signature-box {
            width: 48%;
            border-top: 1px dashed #64748b;
            padding-top: 6px;
            text-align: center;
            font-size: 10px;
          }
          .footer-note {
            margin-top: 20px;
            text-align: center;
            font-size: 8px;
            color: #94a3b8;
            border-top: 1px solid #e2e8f0;
            padding-top: 6px;
          }
        </style>
      </head>
      <body>
        <table class="header-table">
          <tr>
            <td style="width: 60%;">
              <div class="title-epa">Establecimiento Público Ambiental - EPA Cartagena</div>
              <div class="subtitle-epa">Subdirección Técnica • Laboratorio de Calidad Ambiental</div>
              <span class="norma-badge">Control de Recepción ISO/IEC 17025</span>
            </td>
            <td style="width: 40%; vertical-align: top;">
              <div class="doc-name">Comprobante de Recepción</div>
              <div style="font-size: 9px; color: #64748b; text-align: right; margin-top: 2px;">
                Radicado: <strong>${muestra.solicitudes_servicio?.radicado || 'N/A'}</strong>
              </div>
            </td>
          </tr>
        </table>

        <div class="veredicto-box">
          <div>
            <div style="font-size: 9px; text-transform: uppercase; font-weight: bold; opacity: 0.85;">Veredicto de Admisión al Laboratorio:</div>
            <div class="veredicto-title">${veredictoTexto}</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 9px; text-transform: uppercase; font-weight: bold; opacity: 0.85;">Estado de la Muestra:</div>
            <div style="font-size: 12px; font-weight: 900; text-transform: uppercase;">${muestra.estado}</div>
          </div>
        </div>

        <div class="section-title">1. Identificación de la Muestra y Solicitud</div>
        <div class="grid-2">
          <div class="grid-col">
            <table class="data-table">
              <tr>
                <td class="label">Código Muestra:</td>
                <td class="value"><strong style="font-size:12px; color: ${esRechazada ? '#dc2626' : '#059669'};">${codigoVisible}</strong></td>
              </tr>
              <tr>
                <td class="label">Nombre / Descr:</td>
                <td class="value">${muestra.nombre_muestra || 'Sin descripción'}</td>
              </tr>
              <tr>
                <td class="label">Monitoreo ID:</td>
                <td class="value"><strong style="font-family:monospace;">${muestra.id_monitoreo || 'N/A'}</strong></td>
              </tr>
            </table>
          </div>
          <div class="grid-col">
            <table class="data-table">
              <tr>
                <td class="label">Cliente / Entidad:</td>
                <td class="value"><strong>${nombreCliente}</strong></td>
              </tr>
              <tr>
                <td class="label">NIT / Identif:</td>
                <td class="value">${nitCliente}</td>
              </tr>
              <tr>
                <td class="label">Radicado Solicitud:</td>
                <td class="value">${muestra.solicitudes_servicio?.radicado || 'N/A'}</td>
              </tr>
            </table>
          </div>
        </div>

        <div class="section-title">2. Datos de Muestreo en Campo</div>
        <div class="grid-2">
          <div class="grid-col">
            <table class="data-table">
              <tr>
                <td class="label">Estación de Monitoreo:</td>
                <td class="value">
                  <strong>${muestra.estaciones_monitoreo?.nombre || 'N/A'}</strong>
                  ${muestra.estaciones_monitoreo?.codigo_estacion ? ` [${muestra.estaciones_monitoreo.codigo_estacion}]` : ''}
                </td>
              </tr>
              <tr>
                <td class="label">Tipo de Matriz:</td>
                <td class="value"><strong>${muestra.estaciones_monitoreo?.tipo_matriz || 'N/A'}</strong></td>
              </tr>
              <tr>
                <td class="label">Coordenadas GPS:</td>
                <td class="value">
                  ${muestra.estaciones_monitoreo?.latitud && muestra.estaciones_monitoreo?.longitud 
                    ? `Lat: ${muestra.estaciones_monitoreo.latitud}, Lon: ${muestra.estaciones_monitoreo.longitud}` 
                    : 'No georreferenciada'}
                </td>
              </tr>
            </table>
          </div>
          <div class="grid-col">
            <table class="data-table">
              <tr>
                <td class="label">Fecha Muestreo:</td>
                <td class="value">${fechaFormateada}</td>
              </tr>
              <tr>
                <td class="label">Hora Muestreo:</td>
                <td class="value">${muestra.hora_monitoreo || 'No registrada'}</td>
              </tr>
              <tr>
                <td class="label">${rolMuestreador}:</td>
                <td class="value"><strong>${muestra.responsable_muestreo?.nombre_completo || 'No asignado'}</strong></td>
              </tr>
            </table>
          </div>
        </div>

        <div class="section-title">3. Parámetros de Control de Calidad en Recepción (ISO 17025)</div>
        <table class="kpi-table">
          <thead>
            <tr>
              <th>Parámetro Verificado</th>
              <th>Valor / Condición Observada</th>
              <th>Criterio Normativo</th>
              <th>Conformidad</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Temperatura de Llegada</strong></td>
              <td><strong style="font-size:11px;">${rec.temperatura !== undefined ? `${rec.temperatura}°C` : 'N/A'}</strong></td>
              <td>Rango de transporte (≤ 6.0°C)</td>
              <td>
                <span style="font-weight:bold; color: ${rec.temperatura <= 6 ? '#059669' : '#d97706'};">
                  ${rec.temperatura <= 6 ? '✓ CONFORME' : '⚠ FUERA DE RANGO'}
                </span>
              </td>
            </tr>
            <tr>
              <td><strong>Condición de Envases</strong></td>
              <td>${rec.condicionEnvase?.toUpperCase() || 'CONFORME'}</td>
              <td>Herméticos, rotulados, sin roturas ni fugas</td>
              <td>
                <span style="font-weight:bold; color: ${rec.condicionEnvase === 'conforme' ? '#059669' : '#dc2626'};">
                  ${rec.condicionEnvase === 'conforme' ? '✓ CONFORME' : '⚠ NO CONFORME'}
                </span>
              </td>
            </tr>
            <tr>
              <td><strong>Cadena de Custodia</strong></td>
              <td>${rec.cadenaCustodiaConforme ? 'Entregada debidamente firmada' : 'Incompleta o Ausente'}</td>
              <td>Formato F-LC-01 diligenciado y firmado</td>
              <td>
                <span style="font-weight:bold; color: ${rec.cadenaCustodiaConforme ? '#059669' : '#dc2626'};">
                  ${rec.cadenaCustodiaConforme ? '✓ CONFORME' : '⚠ NO CONFORME'}
                </span>
              </td>
            </tr>
            <tr>
              <td><strong>Preservación Química/Física</strong></td>
              <td>${rec.cumplePreservacion ? 'Preservación conforme por matriz' : 'Incumple preservación'}</td>
              <td>Adición de reactivo / refrigeración previa</td>
              <td>
                <span style="font-weight:bold; color: ${rec.cumplePreservacion ? '#059669' : '#dc2626'};">
                  ${rec.cumplePreservacion ? '✓ CONFORME' : '⚠ NO CONFORME'}
                </span>
              </td>
            </tr>
            <tr>
              <td><strong>Plan de Muestreo / Procedimiento</strong></td>
              <td colspan="3"><strong>${rec.planMuestreo || 'Protocolo de Muestreo de Aguas / EPA-CT'}</strong></td>
            </tr>
          </tbody>
        </table>

        <div class="section-title">4. Envases Programados e Ingresados</div>
        <div style="margin-bottom: 8px;">
          ${envasesHtml}
        </div>

        ${rec.observaciones ? `
          <div class="section-title">5. Observaciones y Novedades de Recepción</div>
          <div class="obs-box">
            <strong>Notas del Receptor:</strong><br>
            ${rec.observaciones}
          </div>
        ` : ''}

        <div class="section-title">6. Trazabilidad de Entrega y Recepción</div>
        <table style="width:100%; border-collapse:collapse; margin-bottom: 20px;">
          <tr>
            <td style="width:50%; vertical-align:top; font-size:10px;">
              <strong>Recepción en Laboratorio:</strong><br>
              Recibido por: <strong>${rec.recibidoPor || 'Personal de Laboratorio'}</strong><br>
              Fecha y Hora: ${fechaRecFormateada}<br>
              Hora Registrada: ${rec.horaRecepcion || '12:00'}
            </td>
            <td style="width:50%; vertical-align:top; font-size:10px;">
              <strong>Analista Asignado para Ensayos:</strong><br>
              Analista: <strong>${muestra.usuarios?.nombre_completo || 'Pendiente de Asignación'}</strong><br>
              Laboratorio Central EPA Cartagena
            </td>
          </tr>
        </table>

        <table style="width:100%; margin-top: 35px;">
          <tr>
            <td class="signature-box">
              <br><br>
              <strong>ENTREGADO POR</strong><br>
              ${rolMuestreador}: ${muestra.responsable_muestreo?.nombre_completo || 'N/A'}<br>
              C.C.: __________________________
            </td>
            <td style="width: 4%;"></td>
            <td class="signature-box">
              <br><br>
              <strong>RECIBIDO POR (LABORATORIO)</strong><br>
              ${rec.recibidoPor || 'Personal de Recepción'}<br>
              Firma y Sello de Entrada
            </td>
          </tr>
        </table>

        <div class="footer-note">
          Documento emitido electrónicamente por el Sistema LIMS - Laboratorio de Calidad Ambiental EPA Cartagena.<br>
          Copia controlada generada para fines de trazabilidad de custodia según NTC-ISO/IEC 17025.
        </div>
      </body>
      </html>
    `;

    doc.open();
    doc.write(htmlContent);
    doc.close();

    iframe.contentWindow?.focus();
    setTimeout(() => {
      iframe.contentWindow?.print();
    }, 250);
  };

  return createPortal(
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 sm:p-6 animate-fade-in overflow-y-auto">
      <div className="bg-surface rounded-2xl shadow-2xl w-full max-w-2xl border border-outline-variant/30 my-auto flex flex-col max-h-[90vh] overflow-hidden">
        {/* Encabezado */}
        <div className="flex-shrink-0 px-6 py-4 border-b border-outline-variant/30 flex justify-between items-center bg-surface-container-low/80">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              esRechazada ? 'bg-red-500/10 text-red-600' : 'bg-primary/10 text-primary'
            }`}>
              <span className="material-symbols-outlined text-[24px]">
                {esRechazada ? 'cancel' : 'verified'}
              </span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-on-surface">
                Comprobante de Recepción y Cadena de Custodia
              </h3>
              <p className="text-xs text-on-surface-variant font-mono">
                <span className={esRechazada ? 'text-red-600 font-bold' : 'text-primary font-bold'}>
                  {codigoVisible}
                </span>{' '}
                • {muestra.id_monitoreo || 'Sin Monitoreo'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleImprimirAislado(false)}
              title="Imprimir exclusivamente los datos del comprobante"
              className="px-3 py-1.5 rounded-xl border border-outline-variant hover:bg-surface-container text-xs font-bold text-on-surface flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-primary">print</span>
              Imprimir
            </button>
            <button
              onClick={() => handleImprimirAislado(true)}
              title="Guardar o descargar como archivo PDF limpio"
              className="px-3 py-1.5 rounded-xl bg-primary hover:bg-primary/90 text-on-primary text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">picture_as_pdf</span>
              Generar PDF
            </button>
            <button
              onClick={onClose}
              className="text-on-surface-variant hover:text-error transition-colors p-1.5 rounded-lg hover:bg-surface-container cursor-pointer ml-1"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>

        {/* Contenido Visual en Pantalla */}
        <div className="p-6 space-y-6 text-xs text-on-surface overflow-y-auto flex-1">
          {/* Veredicto Banner */}
          <div className={`p-4 rounded-xl border flex items-center justify-between ${
            rec.veredicto === 'aceptada' 
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200' 
              : rec.veredicto === 'aceptada_con_desviacion'
              ? 'bg-amber-50 text-amber-900 border-amber-200'
              : 'bg-red-50 text-red-900 border-red-200'
          }`}>
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[28px]">
                {rec.veredicto === 'aceptada' ? 'check_circle' : rec.veredicto === 'aceptada_con_desviacion' ? 'warning' : 'cancel'}
              </span>
              <div>
                <p className="text-xs uppercase font-extrabold tracking-wider">
                  Veredicto de Admisión al Laboratorio
                </p>
                <h4 className="text-base font-extrabold">
                  {rec.veredicto === 'aceptada' && 'MUESTRA CONFORME - ACEPTADA'}
                  {rec.veredicto === 'aceptada_con_desviacion' && 'ACEPTADA CON DESVIACIÓN / OBSERVACIONES'}
                  {esRechazada && 'MUESTRA RECHAZADA - NO APTA PARA ENSAYO'}
                  {!rec.veredicto && 'PENDIENTE DE REGISTRO'}
                </h4>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase font-bold text-on-surface-variant">Estado Actual</p>
              <span className={`font-mono font-bold text-xs uppercase px-2 py-0.5 rounded bg-white/80 border ${
                esRechazada ? 'text-red-700 border-red-300' : 'text-emerald-700 border-emerald-300'
              }`}>
                {muestra.estado}
              </span>
            </div>
          </div>

          {/* Grilla de Datos de la Muestra */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-surface-container-low/50 p-4 rounded-xl border border-outline-variant/30">
            <div>
              <p className="text-on-surface-variant font-bold text-[10px] uppercase">Código de Muestra</p>
              <p className={`font-mono font-extrabold text-sm ${esRechazada ? 'text-red-600' : 'text-primary'}`}>
                {codigoVisible}
              </p>
              {muestra.nombre_muestra && (
                <p className="font-medium text-on-surface mt-0.5">{muestra.nombre_muestra}</p>
              )}
            </div>

            <div>
              <p className="text-on-surface-variant font-bold text-[10px] uppercase">Estación y Matriz</p>
              <p className="font-bold text-on-surface flex items-center gap-1.5 flex-wrap">
                <span>{muestra.estaciones_monitoreo?.nombre || 'N/A'}</span>
                {muestra.estaciones_monitoreo?.codigo_estacion && (
                  <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-[11px] font-bold">
                    [{muestra.estaciones_monitoreo.codigo_estacion}]
                  </span>
                )}
              </p>
              <p className="text-on-surface-variant text-[11px]">
                Matriz: <strong>{muestra.estaciones_monitoreo?.tipo_matriz || 'N/A'}</strong>
                {muestra.estaciones_monitoreo?.latitud && muestra.estaciones_monitoreo?.longitud && (
                  <span> • GPS: ({muestra.estaciones_monitoreo.latitud}, {muestra.estaciones_monitoreo.longitud})</span>
                )}
              </p>
            </div>

            <div>
              <p className="text-on-surface-variant font-bold text-[10px] uppercase">Cliente / Solicitud</p>
              <p className="font-bold text-on-surface">{nombreCliente}</p>
              <p className="text-on-surface-variant text-[11px]">
                NIT: {nitCliente} • Radicado: {muestra.solicitudes_servicio?.radicado || 'N/A'}
              </p>
            </div>

            <div>
              <p className="text-on-surface-variant font-bold text-[10px] uppercase">Fecha y Hora de Muestreo</p>
              <p className="font-semibold text-on-surface">
                {muestra.fecha_recoleccion ? new Date(muestra.fecha_recoleccion).toLocaleDateString() : 'N/A'}
                {muestra.hora_monitoreo ? ` a las ${muestra.hora_monitoreo}` : ''}
              </p>
              <p className="text-on-surface-variant text-[11px]">
                <strong className="text-on-surface">{rolMuestreador}:</strong>{' '}
                {muestra.responsable_muestreo?.nombre_completo || 'No especificado'}
              </p>
            </div>
          </div>

          {/* Variables Críticas de Recepción */}
          <div className="border border-outline-variant/30 rounded-xl overflow-hidden">
            <div className="bg-surface-container-low px-4 py-2 border-b border-outline-variant/30 font-bold uppercase tracking-wider text-[11px] text-on-surface">
              Variables de Control en Recepción (ISO/IEC 17025)
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <span className="text-on-surface-variant text-[10px] uppercase font-bold block">
                  Temperatura de Llegada
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[18px] text-blue-600">thermostat</span>
                  <span className="font-mono text-base font-extrabold text-blue-700">
                    {rec.temperatura !== undefined ? `${rec.temperatura}°C` : 'N/A'}
                  </span>
                </div>
                <span className="text-[10px] text-on-surface-variant block">
                  {rec.temperatura !== undefined && rec.temperatura <= 6 ? 'Dentro de rango (≤6°C)' : 'Fuera de rango'}
                </span>
              </div>

              <div className="space-y-1">
                <span className="text-on-surface-variant text-[10px] uppercase font-bold block">
                  Condición de Envases
                </span>
                <span className="font-semibold text-on-surface capitalize block">
                  {rec.condicionEnvase === 'conforme' && 'Conforme (Íntegros)'}
                  {rec.condicionEnvase === 'con_observaciones' && 'Con Observaciones'}
                  {rec.condicionEnvase === 'no_conforme' && 'No Conforme'}
                  {!rec.condicionEnvase && 'N/A'}
                </span>
                <span className="text-[10px] text-on-surface-variant block">
                  Preservación: {rec.cumplePreservacion ? 'Verificada' : 'No verificada'}
                </span>
              </div>

              <div className="space-y-1">
                <span className="text-on-surface-variant text-[10px] uppercase font-bold block">
                  Cadena de Custodia
                </span>
                <span className="font-semibold text-on-surface block">
                  {rec.cadenaCustodiaConforme ? 'Entregada y Conforme' : 'Incompleta / Ausente'}
                </span>
                <span className="text-[10px] text-on-surface-variant block">
                  Plan: {rec.planMuestreo || 'Protocolo de Muestreo de Aguas / EPA-CT'}
                </span>
              </div>
            </div>
          </div>

          {/* Envases Verificados */}
          {envasesRequeridos.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                Envases Programados y Verificados
              </p>
              <div className="flex flex-wrap gap-2">
                {envasesRequeridos.map((env: any, idx: number) => (
                  <span key={idx} className="px-3 py-1 bg-surface-container-low rounded-lg border border-outline-variant/30 text-xs font-medium">
                    <strong className="text-primary">{env.cantidad}x</strong> {env.tipoEnvase} <span className="text-on-surface-variant">({env.preservacion})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Observaciones */}
          {rec.observaciones && (
            <div className="bg-amber-500/5 p-4 rounded-xl border border-amber-500/20 space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                Observaciones Registradas
              </p>
              <p className="text-xs text-on-surface leading-relaxed">
                {rec.observaciones}
              </p>
            </div>
          )}

          {/* Trazabilidad y Firmas */}
          <div className="pt-4 border-t border-outline-variant/30 grid grid-cols-1 sm:grid-cols-2 gap-6 text-[11px]">
            <div>
              <p className="text-on-surface-variant uppercase font-bold text-[10px]">Recibido Por (Laboratorio)</p>
              <p className="font-bold text-on-surface mt-0.5">{rec.recibidoPor || 'Personal de Recepción'}</p>
              <p className="text-on-surface-variant">
                {rec.fechaRecepcion ? new Date(rec.fechaRecepcion).toLocaleString() : 'N/A'}
              </p>
            </div>

            <div className="sm:text-right">
              <p className="text-on-surface-variant uppercase font-bold text-[10px]">Analista Asignado al Monitoreo</p>
              <p className="font-bold text-on-surface mt-0.5">{muestra.usuarios?.nombre_completo || 'No asignado'}</p>
              <p className="text-on-surface-variant">Laboratorio Central EPA Cartagena</p>
            </div>
          </div>
        </div>

        {/* Pie del Modal */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-outline-variant/30 flex justify-between items-center bg-surface-container-low/50">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleImprimirAislado(false)}
              className="px-4 py-2 rounded-xl border border-outline-variant hover:bg-surface-container text-xs font-bold text-on-surface flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-primary">print</span>
              Imprimir Comprobante
            </button>
            <button
              type="button"
              onClick={() => handleImprimirAislado(true)}
              className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-on-primary text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">picture_as_pdf</span>
              Generar Archivo PDF
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-bold text-xs transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
