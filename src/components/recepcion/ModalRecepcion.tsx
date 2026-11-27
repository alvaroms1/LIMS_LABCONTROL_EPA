"use client";

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { DatosRecepcion } from '@/app/(dashboard)/recepcion/actions';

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
  solicitudes_servicio?: { radicado: string; tipo_solicitud?: string; detalles?: any; clientes?: { nombre_empresa: string } | null } | null;
  responsable_muestreo?: { id?: string; nombre_completo: string; rol?: string | null } | null;
}

interface ModalRecepcionProps {
  isOpen: boolean;
  onClose: () => void;
  muestra?: Muestra | null; // Si es individual
  loteMuestras?: Muestra[]; // Si es en lote
  onSubmit: (datos: DatosRecepcion) => Promise<void>;
  isSubmitting: boolean;
}

export default function ModalRecepcion({
  isOpen,
  onClose,
  muestra,
  loteMuestras = [],
  onSubmit,
  isSubmitting
}: ModalRecepcionProps) {
  const isLote = loteMuestras.length > 0;
  const targetMuestra = muestra || (loteMuestras[0] || null);

  // Estados del formulario
  const [temperatura, setTemperatura] = useState<string>('4.0');
  const [condicionEnvase, setCondicionEnvase] = useState<'conforme' | 'con_observaciones' | 'no_conforme'>('conforme');
  const [cadenaCustodiaConforme, setCadenaCustodiaConforme] = useState<boolean>(true);
  const [cumplePreservacion, setCumplePreservacion] = useState<boolean>(true);
  const [planMuestreo, setPlanMuestreo] = useState<string>('Protocolo de Muestreo de Aguas / EPA-CT');
  const [horaRecepcion, setHoraRecepcion] = useState<string>('12:00');
  const [veredicto, setVeredicto] = useState<'aceptada' | 'aceptada_con_desviacion' | 'rechazada'>('aceptada');
  const [observaciones, setObservaciones] = useState<string>('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Al abrir el modal o cambiar la muestra, sincronizar con la hora actual exacta del equipo/PC
  useEffect(() => {
    if (isOpen) {
      if (targetMuestra?.metricas?.recepcion?.horaRecepcion) {
        setHoraRecepcion(targetMuestra.metricas.recepcion.horaRecepcion);
      } else {
        const d = new Date();
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        setHoraRecepcion(`${hh}:${mm}`);
      }

      if (targetMuestra?.metricas?.recepcion) {
        const r = targetMuestra.metricas.recepcion;
        setTemperatura(String(r.temperatura ?? '4.0'));
        setCondicionEnvase(r.condicionEnvase || 'conforme');
        setCadenaCustodiaConforme(r.cadenaCustodiaConforme ?? true);
        setCumplePreservacion(r.cumplePreservacion ?? true);
        setPlanMuestreo(r.planMuestreo || 'Protocolo de Muestreo de Aguas / EPA-CT');
        setVeredicto(r.veredicto || 'aceptada');
        setObservaciones(r.observaciones || '');
      } else {
        setTemperatura('4.0');
        setCondicionEnvase('conforme');
        setCadenaCustodiaConforme(true);
        setCumplePreservacion(true);
        setPlanMuestreo('Protocolo de Muestreo de Aguas / EPA-CT');
        setVeredicto('aceptada');
        setObservaciones('');
      }
    }
  }, [isOpen, targetMuestra]);

  if (!isOpen || (!muestra && loteMuestras.length === 0)) return null;

  // Análisis térmico dinámico
  const tempNum = parseFloat(temperatura);
  const esTempValida = !isNaN(tempNum);

  let tempStatus: 'optimo' | 'advertencia' | 'critico' = 'optimo';
  if (esTempValida) {
    if (tempNum <= 6.0) tempStatus = 'optimo';
    else if (tempNum <= 10.0) tempStatus = 'advertencia';
    else tempStatus = 'critico';
  }

  // Envases configurados
  const envasesRequeridos = targetMuestra?.metricas?.envases_requeridos || [];

  const handleClose = () => {
    if (confirm("¿Está seguro de que desea cerrar? Los cambios no guardados se perderán.")) {
      onClose();
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!esTempValida) {
      alert("Por favor ingrese una temperatura válida.");
      return;
    }

    // Validación de checklists obligatorios
    const itemsNoChequeados: string[] = [];
    if (!cadenaCustodiaConforme) {
      itemsNoChequeados.push("Cadena de custodia entregada y firmada");
    }
    if (!cumplePreservacion) {
      itemsNoChequeados.push("Preservación física y química verificada");
    }

    let observacionesFinal = observaciones ? observaciones.trim() : '';

    if (itemsNoChequeados.length > 0) {
      const advertencia = `⚠️ ATENCIÓN DE CONTROL DE CALIDAD:\n\nLos siguientes ítems de verificación NO han sido chequeados:\n- ${itemsNoChequeados.join('\n- ')}\n\n¿Desea continuar con la recepción? Al aceptar, se registrarán automáticamente en las observaciones como novedades no conformes.`;
      
      if (!confirm(advertencia)) {
        return;
      }

      // Concatenar el enunciado del checklist no activado a las observaciones
      const textoNovedades = itemsNoChequeados.map(item => `[NO CONFORME]: ${item}`).join('. ');
      if (observacionesFinal) {
        observacionesFinal = `${observacionesFinal}\n\nObservación de Control: ${textoNovedades}.`;
      } else {
        observacionesFinal = `Observación de Control: ${textoNovedades}.`;
      }
      setObservaciones(observacionesFinal);
    }

    if (veredicto !== 'aceptada' && (!observacionesFinal || observacionesFinal.trim().length < 5)) {
      alert("Para registrar una muestra con 'Aceptada con Desviación' o 'Rechazada', es obligatorio escribir observaciones detallando el motivo (mínimo 5 caracteres).");
      return;
    }

    const mensajeConfirm = isLote
      ? `¿Está seguro de registrar la recepción en lote de ${loteMuestras.length} muestra(s) con veredicto '${veredicto.toUpperCase()}' y temperatura de ${tempNum}°C?`
      : veredicto === 'rechazada'
      ? `¿Está seguro de registrar la muestra ${targetMuestra?.codigo_interno} como RECHAZADA (No Apta para Ensayo)? No se le asignará código interno para análisis.`
      : `¿Está seguro de registrar la recepción de la muestra ${targetMuestra?.codigo_interno} con veredicto '${veredicto.toUpperCase()}' y temperatura de ${tempNum}°C?`;

    if (!confirm(mensajeConfirm)) {
      return;
    }

    const datos: DatosRecepcion = {
      temperatura: tempNum,
      condicionEnvase,
      cadenaCustodiaConforme,
      cumplePreservacion,
      planMuestreo: planMuestreo.trim(),
      horaRecepcion,
      veredicto,
      observaciones: observacionesFinal.trim()
    };

    await onSubmit(datos);
  };

  const nombreCliente = targetMuestra?.solicitudes_servicio?.clientes?.nombre_empresa 
    || targetMuestra?.solicitudes_servicio?.detalles?.cliente_interno 
    || 'EPA Cartagena';

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 sm:p-6 animate-fade-in overflow-y-auto">
      <div className="bg-surface rounded-2xl shadow-2xl w-full max-w-2xl border border-outline-variant/30 my-auto flex flex-col max-h-[90vh] overflow-hidden">
        {/* Cabecera del Modal */}
        <div className="flex-shrink-0 px-6 py-4 border-b border-outline-variant/30 flex justify-between items-center bg-surface-container-low/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-[24px]">
                {isLote ? 'inventory_2' : 'move_to_inbox'}
              </span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-on-surface">
                {isLote ? 'Recepción de Muestras en Lote' : 'Recepción de Muestra en Laboratorio'}
              </h3>
              <p className="text-xs text-on-surface-variant">
                Control de llegada, temperatura y cadena de custodia (ISO/IEC 17025)
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-on-surface-variant hover:text-error transition-colors p-1.5 rounded-lg hover:bg-surface-container"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Formulario con cuerpo escroleable y pie fijo */}
        <form onSubmit={handleSubmitForm} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 space-y-5 overflow-y-auto flex-1">
            {/* Ficha Resumen de la Muestra o Lote */}
            <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/30 space-y-2 text-xs">
            {isLote ? (
              <div>
                <div className="flex items-center justify-between font-bold text-sm text-primary mb-1">
                  <span>Monitoreo: {targetMuestra?.id_monitoreo || 'N/A'}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs">
                    {loteMuestras.length} Muestras en el lote
                  </span>
                </div>
                <p className="text-on-surface">
                  <span className="text-on-surface-variant font-medium">Estación:</span>{' '}
                  {targetMuestra?.estaciones_monitoreo?.nombre}
                  {targetMuestra?.estaciones_monitoreo?.codigo_estacion ? ` [${targetMuestra.estaciones_monitoreo.codigo_estacion}]` : ''} ({targetMuestra?.estaciones_monitoreo?.tipo_matriz})
                </p>
                <p className="text-on-surface">
                  <span className="text-on-surface-variant font-medium">
                    {(targetMuestra?.responsable_muestreo?.rol || 'ANALISTA').toUpperCase()}:
                  </span>{' '}
                  {targetMuestra?.responsable_muestreo?.nombre_completo || 'No asignado'}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5 max-h-20 overflow-y-auto pt-1 border-t border-outline-variant/20">
                  {loteMuestras.map(m => (
                    <span key={m.id} className="px-2 py-0.5 rounded bg-white font-mono text-[11px] border border-outline-variant/40">
                      {m.estado === 'rechazada' ? '[SIN CÓDIGO]' : m.codigo_interno}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <p className="text-on-surface-variant">Código de Muestra:</p>
                  {targetMuestra?.estado === 'rechazada' ? (
                    <div>
                      <p className="font-bold text-sm text-red-600 font-mono">[SIN CÓDIGO ASIGNADO]</p>
                      <p className="text-[10px] text-red-500 font-medium">Muestra Rechazada</p>
                    </div>
                  ) : (
                    <p className="font-bold text-sm text-primary font-mono">{targetMuestra?.codigo_interno}</p>
                  )}
                  {targetMuestra?.nombre_muestra && (
                    <p className="text-on-surface font-medium mt-0.5">{targetMuestra.nombre_muestra}</p>
                  )}
                </div>
                <div>
                  <p className="text-on-surface-variant">Estación de Monitoreo:</p>
                  <p className="font-semibold text-on-surface flex items-center gap-1.5 flex-wrap">
                    <span>{targetMuestra?.estaciones_monitoreo?.nombre}</span>
                    {targetMuestra?.estaciones_monitoreo?.codigo_estacion && (
                      <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono text-[11px] font-bold">
                        [{targetMuestra.estaciones_monitoreo.codigo_estacion}]
                      </span>
                    )}
                  </p>
                  <p className="text-on-surface-variant text-[11px]">Matriz: {targetMuestra?.estaciones_monitoreo?.tipo_matriz}</p>
                </div>
                <div>
                  <p className="text-on-surface-variant">Solicitud / Cliente:</p>
                  <p className="font-medium text-on-surface">{nombreCliente}</p>
                  <p className="text-on-surface-variant text-[11px]">Radicado: {targetMuestra?.solicitudes_servicio?.radicado || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-on-surface-variant">Fecha y Hora de Recolección:</p>
                  <p className="font-medium text-on-surface">
                    {targetMuestra?.fecha_recoleccion ? new Date(targetMuestra.fecha_recoleccion).toLocaleDateString() : 'N/A'}
                    {targetMuestra?.hora_monitoreo ? ` a las ${targetMuestra.hora_monitoreo}` : ''}
                  </p>
                  <p className="text-on-surface-variant text-[11px]">
                    <span className="font-semibold text-on-surface">
                      {(targetMuestra?.responsable_muestreo?.rol || 'ANALISTA').toUpperCase()}:
                    </span>{' '}
                    {targetMuestra?.responsable_muestreo?.nombre_completo || 'N/A'}
                  </p>
                </div>
              </div>
            )}

            {/* Envases Requeridos por Monitoreo */}
            {envasesRequeridos.length > 0 && (
              <div className="pt-2 border-t border-outline-variant/30 mt-2">
                <p className="font-bold text-on-surface-variant text-[11px] uppercase mb-1.5 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px] text-primary">science</span>
                  Envases programados en el monitoreo:
                </p>
                <div className="flex flex-wrap gap-2">
                  {envasesRequeridos.map((env: any, idx: number) => (
                    <span key={idx} className="px-2.5 py-1 bg-white rounded-lg border border-outline-variant/40 text-[11px] font-medium text-on-surface">
                      <strong className="text-primary">{env.cantidad}x</strong> {env.tipoEnvase} <span className="text-on-surface-variant">({env.preservacion})</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sección 1: Control Térmico y Horario */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Temperatura de Llegada */}
            <div className="space-y-1.5">
              <label className="text-xs uppercase font-bold text-on-surface-variant flex items-center justify-between">
                <span>Temperatura de Llegada (°C) *</span>
                <span className="text-[10px] lowercase text-on-surface-variant font-normal">sensor / termómetro</span>
              </label>
              <div className="relative flex items-center">
                <input
                  type="number"
                  step="0.1"
                  required
                  value={temperatura}
                  onChange={(e) => setTemperatura(e.target.value)}
                  placeholder="Ej: 4.5"
                  className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-body-md font-bold text-on-surface outline-none focus:ring-2 focus:ring-primary"
                />
                <span className="absolute right-4 text-sm font-bold text-on-surface-variant">°C</span>
              </div>

              {/* Indicador de Rango Térmico */}
              {esTempValida && (
                <div className={`p-2 rounded-lg text-[11px] font-medium flex items-center gap-1.5 ${
                  tempStatus === 'optimo' 
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' 
                    : tempStatus === 'advertencia'
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}>
                  <span className="material-symbols-outlined text-[16px]">
                    {tempStatus === 'optimo' ? 'check_circle' : tempStatus === 'advertencia' ? 'warning' : 'error'}
                  </span>
                  <span>
                    {tempStatus === 'optimo' && 'Rango térmico óptimo de conservación (≤ 6.0°C)'}
                    {tempStatus === 'advertencia' && 'Alerta: Temperatura superior al rango óptimo refrigerado (> 6.0°C)'}
                    {tempStatus === 'critico' && 'Crítico: Muestra recibida a temperatura ambiente (> 10.0°C)'}
                  </span>
                </div>
              )}
            </div>

            {/* Hora de Recepción */}
            <div className="space-y-1.5">
              <label className="text-xs uppercase font-bold text-on-surface-variant">
                Hora de Recepción en Laboratorio *
              </label>
              <input
                type="time"
                required
                value={horaRecepcion}
                onChange={(e) => setHoraRecepcion(e.target.value)}
                className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-body-md text-on-surface outline-none focus:ring-2 focus:ring-primary"
              />
              <p className="text-[11px] text-on-surface-variant">Hora física de entrega al personal receptor</p>
            </div>
          </div>

          {/* Sección 2: Integridad y Cadena de Custodia */}
          <div className="space-y-3 pt-2 border-t border-outline-variant/30">
            <h4 className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Condiciones de Custodia y Envases
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Condición de Envases */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-on-surface-variant">Condición de Envases</label>
                <select
                  value={condicionEnvase}
                  onChange={(e: any) => setCondicionEnvase(e.target.value)}
                  className="w-full bg-white border border-outline-variant rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                >
                  <option value="conforme">Conforme (Íntegros y rotulados)</option>
                  <option value="con_observaciones">Con Observaciones (Etiqueta/Sellos)</option>
                  <option value="no_conforme">No Conforme (Roto/Fuga/Derrame)</option>
                </select>
              </div>

              {/* Veredicto de Ingreso */}
              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-bold text-on-surface-variant">Veredicto de Recepción *</label>
                <select
                  value={veredicto}
                  onChange={(e: any) => setVeredicto(e.target.value)}
                  className={`w-full font-bold border rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-primary cursor-pointer ${
                    veredicto === 'aceptada' 
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300' 
                      : veredicto === 'aceptada_con_desviacion'
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-red-50 text-red-800 border-red-300'
                  }`}
                >
                  <option value="aceptada">Aceptada Conforme (Ingreso Estándar)</option>
                  <option value="aceptada_con_desviacion">Aceptada con Desviación (Proceder con Nota)</option>
                  <option value="rechazada">Rechazada (No Apta para Ensayo)</option>
                </select>
              </div>
            </div>

            {/* Checkboxes de Validación */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-center gap-2.5 p-2.5 bg-surface-container-low rounded-xl border border-outline-variant/30 cursor-pointer hover:bg-surface-container transition-colors">
                <input
                  type="checkbox"
                  checked={cadenaCustodiaConforme}
                  onChange={(e) => setCadenaCustodiaConforme(e.target.checked)}
                  className="w-4 h-4 text-primary rounded focus:ring-primary border-outline-variant"
                />
                <span className="text-xs text-on-surface font-medium">
                  Cadena de custodia entregada y firmada
                </span>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 bg-surface-container-low rounded-xl border border-outline-variant/30 cursor-pointer hover:bg-surface-container transition-colors">
                <input
                  type="checkbox"
                  checked={cumplePreservacion}
                  onChange={(e) => setCumplePreservacion(e.target.checked)}
                  className="w-4 h-4 text-primary rounded focus:ring-primary border-outline-variant"
                />
                <span className="text-xs text-on-surface font-medium">
                  Preservación física y química verificada
                </span>
              </label>
            </div>
          </div>

          {/* Sección 3: Plan y Observaciones */}
          <div className="space-y-3 pt-2 border-t border-outline-variant/30">
            <div>
              <label className="text-xs uppercase font-bold text-on-surface-variant block mb-1">
                Plan de Muestreo / Procedimiento de Recepción *
              </label>
              <select
                required
                value={planMuestreo}
                onChange={(e) => setPlanMuestreo(e.target.value)}
                className="w-full bg-white border border-outline-variant rounded-xl px-4 py-2.5 text-xs text-on-surface outline-none focus:ring-2 focus:ring-primary cursor-pointer font-medium"
              >
                <option value="Protocolo de Muestreo de Aguas / EPA-CT">Protocolo de Muestreo de Aguas - EPA CT</option>
                <option value="Protocolo CLIENTE">Protocolo CLIENTE</option>
              </select>
            </div>

            <div>
              <label className="text-xs uppercase font-bold text-on-surface-variant flex items-center justify-between mb-1">
                <span>Observaciones de Recepción {veredicto !== 'aceptada' ? '(OBLIGATORIO) *' : '(Opcional)'}</span>
                {veredicto !== 'aceptada' && (
                  <span className="text-[10px] text-amber-600 font-bold">Describa la causa de la desviación o rechazo</span>
                )}
              </label>
              <textarea
                rows={3}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder={veredicto !== 'aceptada' 
                  ? "Indique claramente la razón (ej: muestra llegó a 8.5°C por demora en transporte, frasco presentó leve fisura, etc.)"
                  : "Notas adicionales sobre el estado de la muestra o envases..."}
                className="w-full bg-white border border-outline-variant rounded-xl p-3 text-xs text-on-surface outline-none focus:ring-2 focus:ring-primary resize-none"
              />
            </div>
          </div>
        </div>

        {/* Botones de Acción (Fijo en la parte inferior) */}
          <div className="flex-shrink-0 px-6 py-4 border-t border-outline-variant/30 flex justify-end items-center gap-3 bg-surface-container-low/80">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl border border-outline-variant text-on-surface hover:bg-surface-container transition-colors text-sm font-semibold"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-on-primary font-bold text-sm shadow-md shadow-primary/20 transition-all active:scale-95 flex items-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Registrando...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[18px]">check_circle</span>
                  <span>{isLote ? `Recibir ${loteMuestras.length} Muestras` : 'Confirmar Recepción'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
