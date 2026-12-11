"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Contrast,
  Grid,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Undo2,
  Wand2,
} from "lucide-react";
import type { ImageEnhancementConfig, MicrobiologyMethodId } from "../types";
import {
  DEFAULT_ENHANCEMENTS,
  IMAGE_ENHANCEMENT_PRESETS,
} from "../microbiology/protocols";

interface ImageEditorPanelProps {
  originalImageDataUrl: string;
  enhancedImageDataUrl: string;
  enhancements: ImageEnhancementConfig;
  methodId: MicrobiologyMethodId;
  disabled?: boolean;
  filterTitle?: string;
  saveButtonLabel?: string;
  onChangeEnhancements: (next: ImageEnhancementConfig) => void;
  onResetEnhancements: () => void;
  onApplyAndProceed: () => void;
}

interface SliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  hint?: string;
  disabled?: boolean;
  onChange: (val: number) => void;
}

function SliderRow({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  hint,
  disabled,
  onChange,
}: SliderRowProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="font-semibold text-slate-700">
          {label}
        </label>
        <span className="font-mono-code rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
          {value > 0 && min < 0 ? `+${value}` : value}
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer accent-emerald-600 disabled:cursor-not-allowed"
      />
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

export function ImageEditorPanel({
  originalImageDataUrl,
  enhancedImageDataUrl,
  enhancements,
  methodId,
  disabled = false,
  filterTitle,
  saveButtonLabel,
  onChangeEnhancements,
  onResetEnhancements,
  onApplyAndProceed,
}: ImageEditorPanelProps) {
  const [splitComparePct, setSplitComparePct] = useState(100);
  const [showCompareMode, setShowCompareMode] = useState(false);
  const draggingSplitRef = useRef(false);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPointerUp = () => {
      draggingSplitRef.current = false;
    };
    window.addEventListener("pointerup", onPointerUp);
    return () => window.removeEventListener("pointerup", onPointerUp);
  }, []);

  const updateField = <K extends keyof ImageEnhancementConfig>(
    key: K,
    val: ImageEnhancementConfig[K]
  ) => {
    onChangeEnhancements({ ...enhancements, [key]: val });
  };

  const handleSplitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingSplitRef.current || !previewContainerRef.current) return;
    const rect = previewContainerRef.current.getBoundingClientRect();
    const pct = Math.max(
      5,
      Math.min(95, ((e.clientX - rect.left) / rect.width) * 100)
    );
    setSplitComparePct(Math.round(pct));
  };

  const isMembrane = methodId === "m-coliblue24" || methodId === "m-fc";

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Live Before / After Interactive Preview */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Sun className="h-4 w-4 text-emerald-600" />
              Vista Previa del Editor Interno
            </h3>
            <p className="text-xs text-slate-500">
              Ajuste brillo, contraste y nitidez antes de la segmentación automática.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCompareMode((v) => !v);
                setSplitComparePct(50);
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                showCompareMode
                  ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {showCompareMode ? "Comparador Activo (Antes / Después)" : "Comparar Antes / Después"}
            </button>
          </div>
        </div>

        <div
          ref={previewContainerRef}
          onPointerMove={handleSplitPointerMove}
          className="relative flex aspect-square max-h-[540px] w-full items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 select-none"
        >
          {/* Base Original */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={originalImageDataUrl}
            alt="Captura original de placa"
            className="h-full w-full object-contain"
            style={{
              transform: `rotate(${enhancements.rotation}deg)`,
            }}
          />

          {/* Enhanced Overlay (clipped when comparing) */}
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            style={
              showCompareMode
                ? {
                    clipPath: `inset(0 0 0 ${splitComparePct}%)`,
                  }
                : undefined
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={enhancedImageDataUrl || originalImageDataUrl}
              alt="Placa mejorada"
              className="h-full w-full object-contain"
            />
          </div>

          {showCompareMode && (
            <>
              <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white">
                Original
              </span>
              <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-emerald-600/90 px-2.5 py-1 text-[11px] font-semibold text-white">
                Mejorada
              </span>
              <div
                role="slider"
                aria-label="Comparador antes y después"
                aria-valuemin={5}
                aria-valuemax={95}
                aria-valuenow={splitComparePct}
                tabIndex={0}
                onPointerDown={() => {
                  draggingSplitRef.current = true;
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft")
                    setSplitComparePct((p) => Math.max(5, p - 5));
                  if (e.key === "ArrowRight")
                    setSplitComparePct((p) => Math.min(95, p + 5));
                }}
                style={{ left: `${splitComparePct}%` }}
                className="absolute inset-y-0 w-0.5 cursor-ew-resize bg-white shadow-[0_0_8px_rgba(15,23,42,0.5)]"
              >
                <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-emerald-600 bg-white text-xs font-bold text-emerald-700 shadow-md">
                  ⇄
                </div>
              </div>
            </>
          )}
        </div>

        {/* Presets Bar */}
        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Wand2 className="h-3.5 w-3.5 text-emerald-600" />
            Perfiles Rápidos de Laboratorio
          </p>
          <div className="flex flex-wrap gap-2">
            {IMAGE_ENHANCEMENT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={disabled}
                onClick={() =>
                  onChangeEnhancements({
                    ...preset.config,
                    rotation: enhancements.rotation,
                  })
                }
                title={preset.description}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Sliders Panel */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
              Ajustes Ópticos de Fotografía
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  updateField(
                    "rotation",
                    (((enhancements.rotation + 90) % 360) as 0 | 90 | 180 | 270)
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                title="Rotar 90°"
              >
                <RotateCw className="h-3.5 w-3.5" />
                {enhancements.rotation}°
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={onResetEnhancements}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                title="Restablecer valores"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Restablecer
              </button>
            </div>
          </div>

          <div className="space-y-3.5">
            <SliderRow
              id="slider-brightness"
              label="Brillo (Luminancia)"
              value={enhancements.brightness}
              min={-80}
              max={80}
              disabled={disabled}
              onChange={(v) => updateField("brightness", v)}
              hint="Corrige capturas oscuras o sobreexpuestas."
            />
            <SliderRow
              id="slider-contrast"
              label="Contraste"
              value={enhancements.contrast}
              min={-60}
              max={80}
              disabled={disabled}
              onChange={(v) => updateField("contrast", v)}
              hint="Separa colonias tenues del fondo del pad filtrante."
            />
            <SliderRow
              id="slider-sharpness"
              label="Nitidez (Unsharp Mask)"
              value={enhancements.sharpness}
              min={0}
              max={100}
              unit="%"
              disabled={disabled}
              onChange={(v) => updateField("sharpness", v)}
              hint="Define bordes de colonias pequeñas y pares adyacentes."
            />
            <SliderRow
              id="slider-saturation"
              label="Saturación Cromática (Azul / Rojo)"
              value={enhancements.saturation}
              min={-60}
              max={80}
              disabled={disabled}
              onChange={(v) => updateField("saturation", v)}
              hint="Facilita diferenciar E. coli azul vs. coliformes rojos."
            />
            <SliderRow
              id="slider-temperature"
              label="Balance de Blanco (Temperatura)"
              value={enhancements.temperature}
              min={-40}
              max={40}
              disabled={disabled}
              onChange={(v) => updateField("temperature", v)}
              hint="Compensa luz cálida de laboratorio o LED frío."
            />
            <SliderRow
              id="slider-gamma"
              label="Corrección Gamma"
              value={Number(enhancements.gamma.toFixed(2))}
              min={0.6}
              max={1.7}
              step={0.05}
              disabled={disabled}
              onChange={(v) => updateField("gamma", v)}
            />
            <SliderRow
              id="slider-glare"
              label="Supresión de Reflejos Especulares"
              value={enhancements.glareSuppression}
              min={0}
              max={100}
              unit="%"
              disabled={disabled}
              onChange={(v) => updateField("glareSuppression", v)}
              hint="Atenúa destellos brillantes sobre la tapa o humedad."
            />
            {isMembrane && (
              <SliderRow
                id="slider-grid"
                label="Atenuación de Rejilla 47 mm"
                value={enhancements.gridSuppression}
                min={0}
                max={100}
                unit="%"
                disabled={disabled}
                onChange={(v) => updateField("gridSuppression", v)}
                hint="Suaviza las líneas impresas de nitrocelulosa sin borrar colonias."
              />
            )}
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-3">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Contrast className="h-3.5 w-3.5 text-sky-600" />
              Original intacto guardado para auditoría
            </span>
            <span className="inline-flex items-center gap-1">
              <Grid className="h-3.5 w-3.5 text-emerald-600" />
              {enhancements.brightness !== DEFAULT_ENHANCEMENTS.brightness ||
              enhancements.contrast !== 0
                ? "Imagen ajustada"
                : "Ajuste base"}
            </span>
          </div>

          <button
            data-testid="btn-save-filter-edit"
            type="button"
            disabled={disabled}
            onClick={onApplyAndProceed}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600"
          >
            <Sparkles className="h-4 w-4" />
            {disabled
              ? `Edición Guardada y Sellada ✓ (${filterTitle ?? "Solo lectura"})`
              : saveButtonLabel ??
                (filterTitle
                  ? `Guardar Edición (${filterTitle}) y Continuar`
                  : "Continuar al Conteo y Detección de Colonias")}
          </button>
        </div>
      </div>
    </div>
  );
}
