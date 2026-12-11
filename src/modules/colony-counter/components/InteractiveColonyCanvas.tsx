"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Ban,
  Crosshair,
  Eye,
  EyeOff,
  Hand,
  MinusCircle,
  PlusCircle,
  Redo2,
  RefreshCw,
  Repeat,
  RotateCcw,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  CircularROI,
  ColonyCategory,
  ColonyMarker,
  ExclusionZone,
  MicrobiologyMethodId,
} from "../types";
import {
  COLONY_CATEGORY_STYLES,
  MICROBIOLOGY_PROTOCOLS,
} from "../microbiology/protocols";

export type CanvasToolMode =
  | "pan"
  | "add"
  | "remove"
  | "reclassify"
  | "roi"
  | "exclude";

interface InteractiveColonyCanvasProps {
  imageSrc: string;
  imageWidth: number;
  imageHeight: number;
  methodId: MicrobiologyMethodId;
  markers: ColonyMarker[];
  roi: CircularROI;
  exclusionZones: ExclusionZone[];
  locked: boolean;
  detecting?: boolean;
  canUndo: boolean;
  canRedo: boolean;
  activeCategory: ColonyCategory;
  onSelectActiveCategory: (cat: ColonyCategory) => void;
  onAddMarker: (xNorm: number, yNorm: number, category: ColonyCategory) => void;
  onRemoveMarker: (markerId: string) => void;
  onReclassifyMarker: (markerId: string, nextCategory: ColonyCategory) => void;
  onUpdateRoi: (nextRoi: CircularROI) => void;
  onRecalculateColonies?: () => void;
  onAutoCenterRoi?: () => void;
  onAddExclusionZone: (cxNorm: number, cyNorm: number, radiusNorm: number) => void;
  onRemoveExclusionZone: (zoneId: string) => void;
  onUndo: () => void;
  onRedo: () => void;
}

export function InteractiveColonyCanvas({
  imageSrc,
  imageWidth,
  imageHeight,
  methodId,
  markers,
  roi,
  exclusionZones,
  locked,
  detecting = false,
  canUndo,
  canRedo,
  activeCategory,
  onSelectActiveCategory,
  onAddMarker,
  onRemoveMarker,
  onReclassifyMarker,
  onUpdateRoi,
  onRecalculateColonies,
  onAutoCenterRoi,
  onAddExclusionZone,
  onRemoveExclusionZone,
  onUndo,
  onRedo,
}: InteractiveColonyCanvasProps) {
  const protocol = MICROBIOLOGY_PROTOCOLS[methodId];
  const [tool, setTool] = useState<CanvasToolMode>("add");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showMarkers, setShowMarkers] = useState(true);
  const [showNumbers, setShowNumbers] = useState(true);
  const [showQuadrants, setShowQuadrants] = useState(true);
  const [exclusionRadiusNorm, setExclusionRadiusNorm] = useState(0.075);
  const effectiveTool: CanvasToolMode = locked ? "pan" : tool;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const panDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  }>({ active: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0 });

  const roiDragRef = useRef<{
    active: boolean;
    mode: "move" | "resize";
    startRoi: CircularROI;
    startPointer: { x: number; y: number };
  } | null>(null);

  const aspectRatio = useMemo(() => {
    if (!imageWidth || !imageHeight) return 1;
    return imageWidth / imageHeight;
  }, [imageWidth, imageHeight]);

  const toNormalizedCoords = (
    clientX: number,
    clientY: number
  ): { x: number; y: number } | null => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    return {
      x: Math.max(0, Math.min(1, x)),
      y: Math.max(0, Math.min(1, y)),
    };
  };

  const findNearestMarker = (
    xNorm: number,
    yNorm: number,
    maxDistNorm = 0.035
  ): ColonyMarker | null => {
    let best: ColonyMarker | null = null;
    let bestDist = maxDistNorm;
    for (const m of markers) {
      const d = Math.hypot(m.x - xNorm, m.y - yNorm);
      if (d <= Math.max(maxDistNorm, m.radiusNorm * 1.45) && d <= bestDist) {
        bestDist = d;
        best = m;
      }
    }
    return best;
  };

  const nextCategoryInProtocol = (current: ColonyCategory): ColonyCategory => {
    const list = protocol.categories;
    const idx = list.indexOf(current);
    if (idx === -1) return list[0];
    return list[(idx + 1) % list.length];
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (effectiveTool === "pan") {
      panDragRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    if (locked) return;

    const pt = toNormalizedCoords(e.clientX, e.clientY);
    if (!pt) return;

    if (effectiveTool === "roi") {
      const distFromCenter = Math.hypot(pt.x - roi.cx, pt.y - roi.cy);
      const mode = Math.abs(distFromCenter - roi.radius) < 0.06 ? "resize" : "move";
      roiDragRef.current = {
        active: true,
        mode,
        startRoi: roi,
        startPointer: pt,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    if (locked) return;

    if (effectiveTool === "add") {
      // If tapping right on an existing marker, do not duplicate; allow quick toggle if needed
      const existing = findNearestMarker(pt.x, pt.y, 0.018);
      if (!existing) {
        onAddMarker(pt.x, pt.y, activeCategory);
      }
    } else if (effectiveTool === "remove") {
      // Check exclusion zone click first if near center
      const nearZone = exclusionZones.find(
        (z) => Math.hypot(z.cx - pt.x, z.cy - pt.y) <= z.radius
      );
      const nearMarker = findNearestMarker(pt.x, pt.y);
      if (nearMarker) {
        onRemoveMarker(nearMarker.id);
      } else if (nearZone) {
        onRemoveExclusionZone(nearZone.id);
      }
    } else if (effectiveTool === "reclassify") {
      const nearMarker = findNearestMarker(pt.x, pt.y);
      if (nearMarker) {
        onReclassifyMarker(
          nearMarker.id,
          nextCategoryInProtocol(nearMarker.category)
        );
      }
    } else if (effectiveTool === "exclude") {
      const nearZone = exclusionZones.find(
        (z) => Math.hypot(z.cx - pt.x, z.cy - pt.y) <= z.radius * 0.75
      );
      if (nearZone) {
        onRemoveExclusionZone(nearZone.id);
      } else {
        onAddExclusionZone(pt.x, pt.y, exclusionRadiusNorm);
      }
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (panDragRef.current.active) {
      const dx = e.clientX - panDragRef.current.startX;
      const dy = e.clientY - panDragRef.current.startY;
      setPan({
        x: panDragRef.current.origPanX + dx,
        y: panDragRef.current.origPanY + dy,
      });
      return;
    }

    if (roiDragRef.current?.active) {
      const pt = toNormalizedCoords(e.clientX, e.clientY);
      if (!pt) return;
      const { mode, startRoi, startPointer } = roiDragRef.current;
      if (mode === "move") {
        onUpdateRoi({
          ...startRoi,
          cx: Math.max(0.15, Math.min(0.85, startRoi.cx + (pt.x - startPointer.x))),
          cy: Math.max(0.15, Math.min(0.85, startRoi.cy + (pt.y - startPointer.y))),
        });
      } else {
        const newR = Math.hypot(pt.x - startRoi.cx, pt.y - startRoi.cy);
        onUpdateRoi({
          ...startRoi,
          radius: Number(Math.max(0.18, Math.min(0.49, newR)).toFixed(4)),
        });
      }
    }
  };

  const handleStagePointerUp = () => {
    panDragRef.current.active = false;
    roiDragRef.current = null;
  };

  const effScale = Math.sqrt(Math.max(0.1, 1 - roi.rimExclusionPct / 100));

  const toolsList: Array<{
    id: CanvasToolMode;
    label: string;
    icon: React.ReactNode;
    disabledWhenLocked?: boolean;
  }> = [
    { id: "add", label: "Añadir (+)", icon: <PlusCircle className="h-4 w-4" />, disabledWhenLocked: true },
    { id: "remove", label: "Eliminar (-)", icon: <MinusCircle className="h-4 w-4" />, disabledWhenLocked: true },
    { id: "reclassify", label: "Reclasificar", icon: <Repeat className="h-4 w-4" />, disabledWhenLocked: true },
    { id: "roi", label: "Ajustar Aro", icon: <Crosshair className="h-4 w-4" />, disabledWhenLocked: true },
    { id: "exclude", label: "Excluir Zona", icon: <Ban className="h-4 w-4" />, disabledWhenLocked: true },
    { id: "pan", label: "Mover / Zoom", icon: <Hand className="h-4 w-4" /> },
  ];

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
      {/* Top Interactive Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {toolsList.map((t) => {
            const isDisabled = locked && Boolean(t.disabledWhenLocked);
            const active = effectiveTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                disabled={isDisabled}
                onClick={() => setTool(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                } disabled:cursor-not-allowed disabled:opacity-45`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
          {onRecalculateColonies && (
            <button
              data-testid="btn-recalcular-colonias"
              type="button"
              disabled={locked || detecting}
              onClick={onRecalculateColonies}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-600 bg-sky-50 px-2.5 py-1.5 text-xs font-bold text-sky-800 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${detecting ? "animate-spin" : ""}`}
              />
              <span>
                {detecting ? "Recalculando..." : "Recalcular Colonias"}
              </span>
            </button>
          )}
        </div>

        {/* Zoom & Visibility Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={locked || !canUndo}
            onClick={onUndo}
            title="Deshacer"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={locked || !canRedo}
            onClick={onRedo}
            title="Rehacer"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="mx-1 h-5 w-px bg-slate-200" />

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.35).toFixed(2))))}
            title="Alejar"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="font-mono-code min-w-[44px] text-center text-xs font-semibold text-slate-700">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.35).toFixed(2))))}
            title="Acercar"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            title="Restablecer vista"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={locked}
            onClick={() => setShowMarkers((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${
              showMarkers
                ? "border-sky-200 bg-sky-50 text-sky-700"
                : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            {showMarkers ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            Marcas
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => setShowNumbers((v) => !v)}
            className={`rounded-lg border px-2 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${
              showNumbers
                ? "border-slate-300 bg-slate-100 text-slate-800"
                : "border-slate-200 bg-white text-slate-500"
            }`}
          >
            # ID
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => setShowQuadrants((v) => !v)}
            className={`rounded-lg border px-2 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${
              showQuadrants
                ? "border-slate-300 bg-slate-100 text-slate-800"
                : "border-slate-200 bg-white text-slate-500"
            }`}
          >
            Q1–Q4
          </button>
        </div>
      </div>

      {/* Category Selector when Adding / Reclassifying */}
      {(effectiveTool === "add" || effectiveTool === "reclassify") && !locked && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <span className="text-xs font-semibold text-slate-600">
            {effectiveTool === "add" ? "Clase a marcar al tocar:" : "Toca una colonia para rotar su clase:"}
          </span>
          {protocol.categories.map((cat) => {
            const st = COLONY_CATEGORY_STYLES[cat];
            const isSelected = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectActiveCategory(cat)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  isSelected
                    ? "border-slate-900 bg-white text-slate-900 shadow-sm"
                    : "border-slate-200 bg-white/70 text-slate-600 hover:bg-white"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: st.colorHex }}
                />
                {st.shortLabel}
              </button>
            );
          })}
          {!locked && onRecalculateColonies && (
            <button
              data-testid="btn-recalcular-colonias"
              type="button"
              disabled={detecting}
              onClick={onRecalculateColonies}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-600 bg-sky-50 px-2.5 py-1.5 text-xs font-bold text-sky-800 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${detecting ? "animate-spin" : ""}`}
              />
              <span>
                {detecting ? "Recalculando..." : "Recalcular Colonias"}
              </span>
            </button>
          )}
        </div>
      )}

      {effectiveTool === "exclude" && !locked && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <span>
            Toque sobre reflejos o bordes dañados para excluirlos del volumen efectivo (toque una zona roja existente para quitarla).
          </span>
          <label className="flex items-center gap-2 font-semibold">
            Radio:
            <input
              type="range"
              min={0.03}
              max={0.16}
              step={0.01}
              value={exclusionRadiusNorm}
              onChange={(e) => setExclusionRadiusNorm(Number(e.target.value))}
              className="w-24 accent-rose-600"
            />
          </label>
        </div>
      )}

      {effectiveTool === "roi" && !locked && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          <span>
            Arrastre dentro del aro verde para mover el centro del filtro ({roi.plateDiameterMm} mm) o arrastre cerca del borde para ajustar el radio.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {onAutoCenterRoi && (
              <button
                data-testid="btn-auto-center-roi"
                type="button"
                disabled={detecting}
                onClick={onAutoCenterRoi}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 shadow-xs transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Auto-Centrar Aro
              </button>
            )}
            {onRecalculateColonies && (
              <button
                data-testid="btn-roi-recalcular-colonias"
                type="button"
                disabled={detecting}
                onClick={onRecalculateColonies}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${detecting ? "animate-spin" : ""}`}
                />
                {detecting ? "Recalculando..." : "Recalcular Colonias en este Aro"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Interactive Zoomable Viewport */}
      <div className="relative flex max-h-[600px] min-h-[320px] w-full items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          style={{
            aspectRatio: String(aspectRatio),
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center center",
          }}
          className={`relative h-full max-h-[580px] w-auto max-w-full touch-none select-none ${
            effectiveTool === "pan"
              ? "cursor-grab active:cursor-grabbing"
              : effectiveTool === "remove"
                ? "cursor-not-allowed"
                : "cursor-crosshair"
          }`}
        >
          {/* Enhanced Image */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageSrc}
            alt="Placa de cultivo analizada"
            draggable={false}
            crossOrigin={
              imageSrc.startsWith("data:") || imageSrc.startsWith("blob:")
                ? undefined
                : "anonymous"
            }
            className="block h-full w-full rounded-lg object-contain"
          />

          {/* Vector SVG Overlay (ROI, Quadrants, Exclusion Zones, Colony Markers) */}
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {/* Outer physical plate circle */}
            <circle
              cx={roi.cx * 1000}
              cy={roi.cy * 1000}
              r={roi.radius * 1000}
              fill="none"
              stroke="#059669"
              strokeWidth={3 / Math.sqrt(zoom)}
            />

            {/* Rim exclusion effective boundary */}
            <circle
              cx={roi.cx * 1000}
              cy={roi.cy * 1000}
              r={roi.radius * effScale * 1000}
              fill="none"
              stroke="#0ea5e9"
              strokeDasharray="10 7"
              strokeWidth={2 / Math.sqrt(zoom)}
            />

            {/* Quadrants */}
            {showQuadrants && (
              <g stroke="rgba(15, 23, 42, 0.25)" strokeWidth={1.5 / Math.sqrt(zoom)} strokeDasharray="6 6">
                <line
                  x1={(roi.cx - roi.radius) * 1000}
                  y1={roi.cy * 1000}
                  x2={(roi.cx + roi.radius) * 1000}
                  y2={roi.cy * 1000}
                />
                <line
                  x1={roi.cx * 1000}
                  y1={(roi.cy - roi.radius) * 1000}
                  x2={roi.cx * 1000}
                  y2={(roi.cy + roi.radius) * 1000}
                />
              </g>
            )}

            {/* Exclusion Zones */}
            {exclusionZones.map((ez) => (
              <g key={ez.id}>
                <circle
                  cx={ez.cx * 1000}
                  cy={ez.cy * 1000}
                  r={ez.radius * 1000}
                  fill="rgba(239, 68, 68, 0.22)"
                  stroke="#ef4444"
                  strokeWidth={2.5 / Math.sqrt(zoom)}
                />
                <text
                  x={ez.cx * 1000}
                  y={ez.cy * 1000}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#991b1b"
                  fontSize={16 / Math.sqrt(zoom)}
                  fontWeight={700}
                >
                  EXCL
                </text>
              </g>
            ))}

            {/* Colony Markers */}
            {showMarkers &&
              markers.map((m, idx) => {
                const style = COLONY_CATEGORY_STYLES[m.category];
                const mx = m.x * 1000;
                const my = m.y * 1000;
                const mr = Math.max(9, m.radiusNorm * 1000);
                return (
                  <g key={m.id}>
                    <circle
                      cx={mx}
                      cy={my}
                      r={mr + 3}
                      fill="none"
                      stroke={style.colorHex}
                      strokeWidth={(m.source === "manual" ? 3.2 : 2.3) / Math.sqrt(zoom)}
                      strokeDasharray={m.source === "manual" ? "4 2" : undefined}
                    />
                    <circle
                      cx={mx}
                      cy={my}
                      r={3.2 / Math.sqrt(zoom)}
                      fill={style.colorHex}
                    />
                    {showNumbers && (
                      <g>
                        <circle
                          cx={mx + mr * 0.8}
                          cy={my - mr * 0.8}
                          r={11 / Math.sqrt(zoom)}
                          fill="#ffffff"
                          fillOpacity={0.92}
                          stroke={style.colorHex}
                          strokeWidth={1.6 / Math.sqrt(zoom)}
                        />
                        <text
                          x={mx + mr * 0.8}
                          y={my - mr * 0.8}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#0f172a"
                          fontSize={11 / Math.sqrt(zoom)}
                          fontWeight={700}
                        >
                          {idx + 1}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
          </svg>
        </div>

        {/* Floating Live Counter Pill */}
        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-1.5 text-xs shadow-md backdrop-blur">
          <span className="font-bold text-slate-900">
            Total: {markers.length}
          </span>
          {protocol.categories.map((cat) => {
            const st = COLONY_CATEGORY_STYLES[cat];
            const count = markers.filter((m) => m.category === cat).length;
            return (
              <span key={cat} className="inline-flex items-center gap-1 font-medium text-slate-700">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: st.colorHex }}
                />
                {st.shortLabel}: <strong>{count}</strong>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
