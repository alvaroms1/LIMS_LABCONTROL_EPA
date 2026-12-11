"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, Sparkles, Upload, X } from "lucide-react";

interface CameraCaptureModalProps {
  open: boolean;
  plateDiameterMm: number;
  onClose: () => void;
  onCaptureDataUrl: (dataUrl: string) => void;
}

export function CameraCaptureModal({
  open,
  plateDiameterMm,
  onClose,
  onCaptureDataUrl,
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeFileRef = useRef<HTMLInputElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!open) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    async function startCamera() {
      setStarting(true);
      setErrorMsg(null);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMsg(
          "La cámara en vivo requiere contexto seguro (HTTPS) o use el botón de captura nativa del dispositivo."
        );
        setStarting(false);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1920 },
            height: { ideal: 1920 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch {
        if (!cancelled) {
          setErrorMsg(
            "No se pudo acceder a la cámara en vivo. Puedes usar la cámara nativa del celular o seleccionar una fotografía."
          );
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, facingMode]);

  if (!open) return null;

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    // Crop centered square for optimal 1:1 Petri/membrane framing
    const minSide = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - minSide) / 2;
    const sy = (video.videoHeight - minSide) / 2;
    const outSize = Math.min(1280, minSide);

    const canvas = document.createElement("canvas");
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, sx, sy, minSide, minSide, 0, 0, outSize, outSize);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.94);
    onCaptureDataUrl(dataUrl);
    onClose();
  };

  const handleNativeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onCaptureDataUrl(reader.result);
        onClose();
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm"
    >
      <div className="flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="camera-modal-title"
                className="text-sm font-bold text-slate-900 sm:text-base"
              >
                Captura Guiada de Placa ({plateDiameterMm} mm)
              </h2>
              <p className="text-xs text-slate-500">
                Alinee la membrana o caja Petri dentro del anillo verde sin inclinación
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800"
            aria-label="Cerrar cámara"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative aspect-square max-h-[60vh] w-full bg-slate-900">
          {!errorMsg ? (
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
              <Camera className="h-10 w-10 text-emerald-400" />
              <p className="max-w-md text-sm text-slate-200">{errorMsg}</p>
            </div>
          )}

          {/* Circular 47 mm membrane filter alignment reticle */}
          {!errorMsg && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative flex h-[76%] w-[76%] items-center justify-center rounded-full border-2 border-dashed border-emerald-400 shadow-[0_0_0_9999px_rgba(15,23,42,0.32)]">
                <div className="h-[92%] w-[92%] rounded-full border border-sky-300/60" />
                <span className="absolute -top-7 rounded-full bg-slate-900/80 px-3 py-0.5 text-xs font-medium text-emerald-300">
                  Aro de referencia {plateDiameterMm} mm
                </span>
              </div>
            </div>
          )}

          {starting && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-900/60 text-sm font-medium text-white">
              Iniciando cámara...
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-200 bg-white p-4">
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              <strong>Recomendación EPA / SphereFlash:</strong> evite reflejos directos de lámparas sobre el medio húmedo; use luz difusa lateral o caja de luz blanca/oscura perpendicular al filtro.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setFacingMode((m) => (m === "environment" ? "user" : "environment"))
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RefreshCw className="h-4 w-4" />
                Cambiar cámara
              </button>

              <button
                type="button"
                onClick={() => nativeFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Upload className="h-4 w-4" />
                Cámara Nativa / Galería
              </button>
              <input
                ref={nativeFileRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleNativeFile}
                className="hidden"
              />
            </div>

            <button
              type="button"
              disabled={Boolean(errorMsg) || starting}
              onClick={handleCaptureFrame}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Camera className="h-4 w-4" />
              Capturar Fotografía
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
