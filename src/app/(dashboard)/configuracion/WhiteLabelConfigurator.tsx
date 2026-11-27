'use client'

import React, { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  BRANDING_FONTS,
  BRANDING_PRESETS,
  BrandingBgStyle,
  BrandingColorMode,
  BrandingConfig,
  BrandingFontId,
  BrandingFontScale,
  BrandingRadiusStyle,
  DEFAULT_BRANDING,
  getContrastingTextColor,
  getFontCssStack,
  isValidHexColor,
} from '@/utils/brandingConfig'
import { useBranding } from '@/contexts/BrandingContext'
import {
  resetBrandingConfigAction,
  saveBrandingConfigAction,
  uploadBrandingAssetAction,
} from './brandingActions'

type EditorSection = 'empresa' | 'medios' | 'colores' | 'tipografia'
type PreviewTab = 'dashboard' | 'login' | 'informe'

interface AssetUploaderProps {
  id: string
  label: string
  hint: string
  slot: string
  value: string
  fallbackPreview?: string
  isWallpaper?: boolean
  onChange: (url: string) => void
  onUploadFile: (slot: string, file: File) => Promise<void>
  uploadingSlot: string | null
}

function AssetUploaderField({
  id,
  label,
  hint,
  slot,
  value,
  fallbackPreview,
  isWallpaper,
  onChange,
  onUploadFile,
  uploadingSlot,
}: AssetUploaderProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const isUploading = uploadingSlot === slot
  const previewSrc = value || fallbackPreview || ''

  return (
    <div className="p-4 rounded-xl border border-outline-variant/60 bg-surface-container-low/60 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <label htmlFor={id} className="block text-sm font-bold text-on-surface">
            {label}
          </label>
          <p className="text-xs text-on-surface-variant mt-0.5">{hint}</p>
        </div>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-xs font-bold text-error hover:underline flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[15px]">delete</span>
            Quitar
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        {/* Miniatura */}
        <div
          className={`shrink-0 rounded-xl border border-outline-variant/60 bg-white overflow-hidden flex items-center justify-center ${
            isWallpaper ? 'w-full sm:w-32 h-20' : 'w-24 h-16 p-2'
          }`}
        >
          {previewSrc ? (
            <img
              src={previewSrc}
              alt={label}
              className={isWallpaper ? 'w-full h-full object-cover' : 'max-w-full max-h-full object-contain'}
            />
          ) : (
            <span className="material-symbols-outlined text-outline text-[28px]">
              {isWallpaper ? 'wallpaper' : 'image'}
            </span>
          )}
        </div>

        {/* Controles */}
        <div className="flex-1 space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (file) {
                  await onUploadFile(slot, file)
                }
                e.target.value = ''
              }}
            />
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-primary/10 text-primary border border-primary/25 hover:bg-primary hover:text-on-primary transition-colors cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">
                {isUploading ? 'hourglass_top' : 'upload'}
              </span>
              {isUploading ? 'Subiendo...' : 'Subir imagen desde tu equipo'}
            </button>
            <span className="text-[11px] text-on-surface-variant">PNG, JPG, WEBP o SVG (máx. 4 MB)</span>
          </div>

          <input
            id={id}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="O pega una ruta/URL directa (ej. /logo-epa.png o https://...)"
            className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-xs text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
          />
        </div>
      </div>
    </div>
  )
}

interface ColorPickerFieldProps {
  id: string
  label: string
  description: string
  value: string
  allowEmpty?: boolean
  defaultHex: string
  onChange: (hex: string) => void
}

function ColorPickerField({
  id,
  label,
  description,
  value,
  allowEmpty,
  defaultHex,
  onChange,
}: ColorPickerFieldProps) {
  const swatchColor = isValidHexColor(value) ? value : defaultHex

  return (
    <div className="p-3.5 rounded-xl border border-outline-variant/60 bg-surface-container-low/60 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-bold text-on-surface">
          {label}
        </label>
        <p className="text-[11px] text-on-surface-variant leading-snug">{description}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {allowEmpty && value && (
          <button
            type="button"
            onClick={() => onChange('')}
            title="Usar automático"
            className="text-[11px] font-bold text-on-surface-variant hover:text-primary px-2 py-1 rounded border border-outline-variant/60 cursor-pointer"
          >
            Auto
          </button>
        )}
        <input
          type="color"
          aria-label={`Selector de color para ${label}`}
          value={swatchColor}
          onChange={(e) => onChange(e.target.value)}
          className="w-10 h-10 rounded-lg border border-outline-variant cursor-pointer bg-transparent p-0.5"
        />
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={allowEmpty ? 'Automático' : defaultHex}
          maxLength={7}
          className="w-24 rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-2 text-xs font-mono uppercase text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
        />
      </div>
    </div>
  )
}

export default function WhiteLabelConfigurator({
  initialConfig,
}: {
  initialConfig: BrandingConfig
}) {
  const router = useRouter()
  const { setSavedBranding, setLivePreview } = useBranding()

  const [savedSnapshot, setSavedSnapshot] = useState<BrandingConfig>(initialConfig)
  const [draft, setDraft] = useState<BrandingConfig>(initialConfig)
  const [activeSection, setActiveSection] = useState<EditorSection>('empresa')
  const [previewTab, setPreviewTab] = useState<PreviewTab>('dashboard')
  const [applyLivePagePreview, setApplyLivePagePreview] = useState<boolean>(false)
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedSnapshot),
    [draft, savedSnapshot]
  )

  // Aplicar/quitar vista previa global en vivo si el Admin activó el interruptor
  useEffect(() => {
    if (applyLivePagePreview) {
      setLivePreview(draft)
    } else {
      setLivePreview(null)
    }
  }, [applyLivePagePreview, draft, setLivePreview])

  // Al desmontar el componente, limpiar cualquier vista previa temporal no guardada
  useEffect(() => {
    return () => setLivePreview(null)
  }, [setLivePreview])

  const updateField = <K extends keyof BrandingConfig>(key: K, value: BrandingConfig[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }))
    if (feedback) setFeedback(null)
  }

  const handleUploadAsset = async (slot: string, file: File) => {
    setUploadingSlot(slot)
    setFeedback(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('slot', slot)
      const res = await uploadBrandingAssetAction(fd)
      if (!res.success || !res.url) {
        setFeedback({ type: 'error', text: res.error || 'No se pudo subir la imagen.' })
        return
      }
      if (slot === 'logo') updateField('logo_url', res.url)
      if (slot === 'logo_dark') updateField('logo_dark_url', res.url)
      if (slot === 'favicon') updateField('favicon_url', res.url)
      if (slot === 'login_bg') updateField('login_bg_url', res.url)
      if (slot === 'app_bg') {
        setDraft((prev) => ({ ...prev, app_bg_url: res.url!, bg_style: 'image' }))
      }
      setFeedback({
        type: 'success',
        text: 'Imagen cargada correctamente. Recuerda pulsar "Guardar y Aplicar" para conservar el cambio.',
      })
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Error inesperado subiendo archivo.' })
    } finally {
      setUploadingSlot(null)
    }
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!window.confirm('¿Desea confirmar el guardado de esta información?')) return

    setFeedback(null)
    startTransition(async () => {
      const res = await saveBrandingConfigAction(draft)
      if (!res.success || !res.config) {
        setFeedback({ type: 'error', text: res.error || 'Error guardando la configuración de Marca Blanca.' })
        return
      }
      setSavedSnapshot(res.config)
      setDraft(res.config)
      setSavedBranding(res.config)
      setApplyLivePagePreview(false)
      setFeedback({
        type: 'success',
        text: 'Configuración de Marca Blanca guardada y aplicada en toda la plataforma.',
      })
      router.refresh()
    })
  }

  const handleCancel = () => {
    if (!window.confirm('¿Estás seguro de que deseas salir? Se perderán los datos no guardados.')) return
    setDraft(savedSnapshot)
    setApplyLivePagePreview(false)
    setLivePreview(null)
    setFeedback(null)
  }

  const handleResetDefaults = () => {
    if (
      !window.confirm(
        '¿Desea confirmar el restablecimiento de la Marca Blanca a los valores originales del sistema?'
      )
    ) {
      return
    }
    setFeedback(null)
    startTransition(async () => {
      const res = await resetBrandingConfigAction()
      if (!res.success || !res.config) {
        setFeedback({ type: 'error', text: res.error || 'No se pudo restaurar la configuración.' })
        return
      }
      setSavedSnapshot(res.config)
      setDraft(res.config)
      setSavedBranding(res.config)
      setApplyLivePagePreview(false)
      setFeedback({
        type: 'success',
        text: 'Se restauraron los valores originales de Control-Lab EPActg.',
      })
      router.refresh()
    })
  }

  const previewFontStack = getFontCssStack(draft.font_family)
  const previewPrimary = isValidHexColor(draft.primary_color) ? draft.primary_color : DEFAULT_BRANDING.primary_color
  const previewSecondary = isValidHexColor(draft.secondary_color) ? draft.secondary_color : DEFAULT_BRANDING.secondary_color
  const previewOnPrimary = getContrastingTextColor(previewPrimary)
  const previewBg = isValidHexColor(draft.background_color) ? draft.background_color : DEFAULT_BRANDING.background_color
  const previewSurface = isValidHexColor(draft.surface_color) ? draft.surface_color : DEFAULT_BRANDING.surface_color
  const previewIsDark = draft.color_mode === 'dark'

  const sections: { id: EditorSection; label: string; icon: string }[] = [
    { id: 'empresa', label: 'Empresa y Textos', icon: 'apartment' },
    { id: 'medios', label: 'Logos y Fondos', icon: 'wallpaper' },
    { id: 'colores', label: 'Colores y Tema', icon: 'palette' },
    { id: 'tipografia', label: 'Tipografía', icon: 'text_fields' },
  ]

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Cabecera de estado y control exclusivo Admin */}
      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[26px]">branding_watermark</span>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold text-on-surface">
                Personalización Marca Blanca (White-Label)
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary border border-primary/20">
                Exclusivo Administrador
              </span>
              {hasUnsavedChanges && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  Cambios sin guardar
                </span>
              )}
            </div>
            <p className="text-sm text-on-surface-variant mt-0.5">
              Configura la identidad completa del cliente: razón social, NIT, logos, fondos de pantalla, paleta de colores y fuentes para toda la plataforma e informes.
            </p>
            {savedSnapshot.updated_at && (
              <p className="text-[11px] text-on-surface-variant mt-1">
                Última actualización: <strong>{new Date(savedSnapshot.updated_at).toLocaleString('es-CO')}</strong>
                {savedSnapshot.updated_by_name ? ` por ${savedSnapshot.updated_by_name}` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-outline-variant bg-surface-container-low text-xs font-bold text-on-surface cursor-pointer select-none">
            <input
              type="checkbox"
              checked={applyLivePagePreview}
              onChange={(e) => setApplyLivePagePreview(e.target.checked)}
              className="accent-primary w-4 h-4 cursor-pointer"
            />
            Previsualizar en toda la app
          </label>

          <button
            type="button"
            disabled={isPending}
            onClick={handleCancel}
            className="px-4 py-2 rounded-xl border border-outline-variant bg-surface-container-low text-on-surface text-sm font-bold hover:bg-surface-container transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-primary text-on-primary text-sm font-bold shadow-sm hover:opacity-95 transition-all cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]">save</span>
            {isPending ? 'Guardando...' : 'Guardar y Aplicar'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-medium flex items-center gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-error-container border-error/30 text-on-error-container'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">
            {feedback.type === 'success' ? 'check_circle' : 'error'}
          </span>
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Cuerpo principal: Editor (izquierda) + Vista previa en tiempo real (derecha) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* COLUMNA IZQUIERDA: FORMULARIO POR SECCIONES */}
        <div className="xl:col-span-7 bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden">
          {/* Sub-pestañas */}
          <div
            role="tablist"
            aria-label="Secciones de configuración Marca Blanca"
            className="flex flex-wrap gap-1.5 p-3 border-b border-outline-variant bg-surface-container-low"
          >
            {sections.map((sec) => {
              const active = activeSection === sec.id
              return (
                <button
                  key={sec.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveSection(sec.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary shadow-xs'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">{sec.icon}</span>
                  {sec.label}
                </button>
              )
            })}
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {/* SECCIÓN 1: EMPRESA Y TEXTOS */}
            {activeSection === 'empresa' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-on-surface">Identidad del Cliente / Laboratorio</h3>
                  <p className="text-xs text-on-surface-variant">
                    Estos datos reemplazan los textos institucionales en encabezado, sidebar, login e informes imprimibles.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="wl-app-name" className="block text-xs font-bold uppercase text-on-surface-variant">
                      Nombre de la Plataforma *
                    </label>
                    <input
                      id="wl-app-name"
                      type="text"
                      required
                      value={draft.app_name}
                      onChange={(e) => updateField('app_name', e.target.value)}
                      placeholder="Ej. BioLab LIMS Pro"
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="wl-app-short" className="block text-xs font-bold uppercase text-on-surface-variant">
                      Nombre Corto / Versión (Sidebar)
                    </label>
                    <input
                      id="wl-app-short"
                      type="text"
                      value={draft.app_short_name}
                      onChange={(e) => updateField('app_short_name', e.target.value)}
                      placeholder="Ej. BioLab v1.0"
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="wl-company-name" className="block text-xs font-bold uppercase text-on-surface-variant">
                      Razón Social / Nombre de la Empresa Cliente *
                    </label>
                    <input
                      id="wl-company-name"
                      type="text"
                      required
                      value={draft.company_name}
                      onChange={(e) => updateField('company_name', e.target.value)}
                      placeholder="Ej. Laboratorio Ambiental del Caribe S.A.S."
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="wl-nit" className="block text-xs font-bold uppercase text-on-surface-variant">
                      NIT / Identificación Fiscal
                    </label>
                    <input
                      id="wl-nit"
                      type="text"
                      value={draft.company_nit}
                      onChange={(e) => updateField('company_nit', e.target.value)}
                      placeholder="Ej. 900.123.456-7"
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="wl-accreditation" className="block text-xs font-bold uppercase text-on-surface-variant">
                      Norma / Sello de Acreditación
                    </label>
                    <input
                      id="wl-accreditation"
                      type="text"
                      value={draft.accreditation_text}
                      onChange={(e) => updateField('accreditation_text', e.target.value)}
                      placeholder="Ej. ISO/IEC 17025:2017 · ONAC"
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="wl-address" className="block text-xs font-bold uppercase text-on-surface-variant">
                      Dirección Física (Encabezado de Informes)
                    </label>
                    <input
                      id="wl-address"
                      type="text"
                      value={draft.company_address}
                      onChange={(e) => updateField('company_address', e.target.value)}
                      placeholder="Dirección completa, ciudad y sede"
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="wl-email" className="block text-xs font-bold uppercase text-on-surface-variant">
                      Correo Institucional del Laboratorio
                    </label>
                    <input
                      id="wl-email"
                      type="email"
                      value={draft.company_email}
                      onChange={(e) => updateField('company_email', e.target.value)}
                      placeholder="laboratorio@empresa.com"
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="wl-phone" className="block text-xs font-bold uppercase text-on-surface-variant">
                      Teléfono / Línea de Atención
                    </label>
                    <input
                      id="wl-phone"
                      type="text"
                      value={draft.company_phone}
                      onChange={(e) => updateField('company_phone', e.target.value)}
                      placeholder="Ej. +57 (605) 660-0000"
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="wl-website" className="block text-xs font-bold uppercase text-on-surface-variant">
                      Sitio Web
                    </label>
                    <input
                      id="wl-website"
                      type="text"
                      value={draft.company_website}
                      onChange={(e) => updateField('company_website', e.target.value)}
                      placeholder="https://www.empresa.com"
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="wl-tagline" className="block text-xs font-bold uppercase text-on-surface-variant">
                      Eslogan / Descripción Corta
                    </label>
                    <input
                      id="wl-tagline"
                      type="text"
                      value={draft.app_tagline}
                      onChange={(e) => updateField('app_tagline', e.target.value)}
                      placeholder="Sistema de Gestión de Laboratorio"
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="wl-report-footer" className="block text-xs font-bold uppercase text-on-surface-variant">
                      Pie de Página / Sello de Validación en Informes
                    </label>
                    <input
                      id="wl-report-footer"
                      type="text"
                      value={draft.report_footer_text}
                      onChange={(e) => updateField('report_footer_text', e.target.value)}
                      placeholder="Ej. Autenticidad validada en LIMS Empresa"
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="wl-login-welcome" className="block text-xs font-bold uppercase text-on-surface-variant">
                      Mensaje de Bienvenida al Iniciar Sesión
                    </label>
                    <input
                      id="wl-login-welcome"
                      type="text"
                      value={draft.login_welcome_title}
                      onChange={(e) => updateField('login_welcome_title', e.target.value)}
                      placeholder="Ej. ¡Bienvenido al LIMS Corporativo!"
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="wl-login-notice" className="block text-xs font-bold uppercase text-on-surface-variant">
                      Aviso Legal / Acceso en Pantalla de Login
                    </label>
                    <textarea
                      id="wl-login-notice"
                      rows={2}
                      value={draft.login_notice}
                      onChange={(e) => updateField('login_notice', e.target.value)}
                      className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/50 resize-y"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* SECCIÓN 2: LOGOS Y FONDOS DE PANTALLA */}
            {activeSection === 'medios' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-on-surface">Logos, Favicon y Fondos de Pantalla</h3>
                  <p className="text-xs text-on-surface-variant">
                    Sube las imágenes corporativas del cliente. Se almacenan en el Storage de la instancia (nube o servidor local).
                  </p>
                </div>

                <AssetUploaderField
                  id="wl-logo-main"
                  label="Logo Principal de la Empresa"
                  hint="Visible en barra lateral, pantalla de Login, Registro e Informes Oficiales."
                  slot="logo"
                  value={draft.logo_url}
                  fallbackPreview="/logo-epa.png"
                  onChange={(url) => updateField('logo_url', url || '/logo-epa.png')}
                  onUploadFile={handleUploadAsset}
                  uploadingSlot={uploadingSlot}
                />

                <AssetUploaderField
                  id="wl-logo-dark"
                  label="Logo Alternativo para Fondos Oscuros (Opcional)"
                  hint="Si se deja vacío, se usará el Logo Principal sobre fondo claro."
                  slot="logo_dark"
                  value={draft.logo_dark_url}
                  onChange={(url) => updateField('logo_dark_url', url)}
                  onUploadFile={handleUploadAsset}
                  uploadingSlot={uploadingSlot}
                />

                <AssetUploaderField
                  id="wl-favicon"
                  label="Favicon (Ícono de Pestaña del Navegador)"
                  hint="Imagen cuadrada recomendada (32×32 o 64×64 PNG/ICO)."
                  slot="favicon"
                  value={draft.favicon_url}
                  onChange={(url) => updateField('favicon_url', url)}
                  onUploadFile={handleUploadAsset}
                  uploadingSlot={uploadingSlot}
                />

                <AssetUploaderField
                  id="wl-login-bg"
                  label="Fondo de Pantalla para Login y Registro"
                  hint="Fotografía institucional del laboratorio o fondo corporativo para la pantalla de acceso."
                  slot="login_bg"
                  value={draft.login_bg_url}
                  isWallpaper
                  onChange={(url) => updateField('login_bg_url', url)}
                  onUploadFile={handleUploadAsset}
                  uploadingSlot={uploadingSlot}
                />

                <div className="p-4 rounded-xl border border-outline-variant/60 bg-surface-container-low/60 space-y-4">
                  <div>
                    <h4 className="text-sm font-bold text-on-surface">Estilo de Fondo del Dashboard</h4>
                    <p className="text-xs text-on-surface-variant">
                      Elige cómo se muestra el fondo detrás de los módulos internos del LIMS.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'gradient', label: 'Degradado', icon: 'gradient' },
                        { id: 'solid', label: 'Color Sólido', icon: 'format_color_fill' },
                        { id: 'image', label: 'Imagen', icon: 'wallpaper' },
                      ] as { id: BrandingBgStyle; label: string; icon: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateField('bg_style', opt.id)}
                        className={`flex flex-col items-center gap-1 p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          draft.bg_style === opt.id
                            ? 'bg-primary/10 border-primary text-primary'
                            : 'bg-surface-container-lowest border-outline-variant/60 text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[20px]">{opt.icon}</span>
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <AssetUploaderField
                    id="wl-app-bg"
                    label="Imagen de Fondo del Dashboard (Opcional)"
                    hint="Se aplicará con una capa semitransparente para conservar la legibilidad de tablas y formularios."
                    slot="app_bg"
                    value={draft.app_bg_url}
                    isWallpaper
                    onChange={(url) => updateField('app_bg_url', url)}
                    onUploadFile={handleUploadAsset}
                    uploadingSlot={uploadingSlot}
                  />

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-on-surface">
                      <label htmlFor="wl-overlay-opacity">
                        Velo protector sobre imágenes de fondo (legibilidad)
                      </label>
                      <span className="font-mono text-primary">{draft.bg_overlay_opacity}%</span>
                    </div>
                    <input
                      id="wl-overlay-opacity"
                      type="range"
                      min={20}
                      max={96}
                      step={2}
                      value={draft.bg_overlay_opacity}
                      onChange={(e) => updateField('bg_overlay_opacity', Number(e.target.value))}
                      className="w-full accent-primary cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-on-surface-variant">
                      <span>Más visible la imagen</span>
                      <span>Más nítido el texto</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SECCIÓN 3: COLORES Y TEMA */}
            {activeSection === 'colores' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-base font-bold text-on-surface">Paletas Rápidas (1 Clic)</h3>
                  <p className="text-xs text-on-surface-variant">
                    Aplica una combinación armoniosa y luego ajústala al gusto con los selectores de color.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-3">
                    {BRANDING_PRESETS.map((preset) => {
                      const isSelected =
                        draft.primary_color.toLowerCase() === preset.primary_color.toLowerCase() &&
                        draft.secondary_color.toLowerCase() === preset.secondary_color.toLowerCase()
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              primary_color: preset.primary_color,
                              secondary_color: preset.secondary_color,
                              background_color: preset.background_color,
                              surface_color: preset.surface_color,
                              sidebar_bg_color: preset.sidebar_bg_color,
                            }))
                          }
                          className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                              : 'border-outline-variant/60 bg-surface-container-low/50 hover:border-primary/40'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 mb-2">
                            <span
                              className="w-5 h-5 rounded-full border border-black/10"
                              style={{ backgroundColor: preset.primary_color }}
                            />
                            <span
                              className="w-5 h-5 rounded-full border border-black/10"
                              style={{ backgroundColor: preset.secondary_color }}
                            />
                            <span
                              className="w-5 h-5 rounded-full border border-black/10"
                              style={{ backgroundColor: preset.background_color }}
                            />
                          </div>
                          <p className="text-xs font-bold text-on-surface">{preset.name}</p>
                          <p className="text-[10px] text-on-surface-variant leading-snug mt-0.5">
                            {preset.description}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-base font-bold text-on-surface">Colores Personalizados</h3>
                  <ColorPickerField
                    id="wl-color-primary"
                    label="Color Primario de Marca"
                    description="Botones principales, enlaces activos, encabezados y acentos."
                    value={draft.primary_color}
                    defaultHex={DEFAULT_BRANDING.primary_color}
                    onChange={(hex) => updateField('primary_color', hex)}
                  />
                  <ColorPickerField
                    id="wl-color-secondary"
                    label="Color Secundario / Acento"
                    description="Gráficas, badges secundarios y acciones complementarias."
                    value={draft.secondary_color}
                    defaultHex={DEFAULT_BRANDING.secondary_color}
                    onChange={(hex) => updateField('secondary_color', hex)}
                  />
                  <ColorPickerField
                    id="wl-color-bg"
                    label="Fondo General (Modo Claro)"
                    description="Lienzo base detrás de las tarjetas del sistema."
                    value={draft.background_color}
                    defaultHex={DEFAULT_BRANDING.background_color}
                    onChange={(hex) => updateField('background_color', hex)}
                  />
                  <ColorPickerField
                    id="wl-color-surface"
                    label="Color de Tarjetas y Paneles (Modo Claro)"
                    description="Superficie de formularios, tablas y módulos."
                    value={draft.surface_color}
                    defaultHex={DEFAULT_BRANDING.surface_color}
                    onChange={(hex) => updateField('surface_color', hex)}
                  />
                  <ColorPickerField
                    id="wl-color-sidebar"
                    label="Color de Barra Lateral (Opcional)"
                    description="Déjalo en Auto para efecto cristal translúcido."
                    value={draft.sidebar_bg_color}
                    allowEmpty
                    defaultHex="#ffffff"
                    onChange={(hex) => updateField('sidebar_bg_color', hex)}
                  />
                </div>

                {/* Modo Claro / Oscuro y Bordes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 rounded-xl border border-outline-variant/60 bg-surface-container-low/60 space-y-2.5">
                    <span className="block text-xs font-bold uppercase text-on-surface-variant">
                      Modo de Apariencia
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'system', label: 'Sistema', icon: 'contrast' },
                          { id: 'light', label: 'Claro', icon: 'light_mode' },
                          { id: 'dark', label: 'Oscuro', icon: 'dark_mode' },
                        ] as { id: BrandingColorMode; label: string; icon: string }[]
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => updateField('color_mode', mode.id)}
                          className={`flex flex-col items-center gap-1 py-2 px-2 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                            draft.color_mode === mode.id
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface-container-lowest border-outline-variant/60 text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[18px]">{mode.icon}</span>
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-outline-variant/60 bg-surface-container-low/60 space-y-2.5">
                    <span className="block text-xs font-bold uppercase text-on-surface-variant">
                      Estilo de Esquinas / Bordes
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'sharp', label: 'Clásico', radius: '2px' },
                          { id: 'rounded', label: 'Moderno', radius: '8px' },
                          { id: 'pill', label: 'Suave', radius: '16px' },
                        ] as { id: BrandingRadiusStyle; label: string; radius: string }[]
                      ).map((rad) => (
                        <button
                          key={rad.id}
                          type="button"
                          onClick={() => updateField('border_radius', rad.id)}
                          className={`flex flex-col items-center gap-1.5 py-2 px-2 rounded-lg border text-[11px] font-bold transition-all cursor-pointer ${
                            draft.border_radius === rad.id
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface-container-lowest border-outline-variant/60 text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          <span
                            className="w-6 h-4 border-2 border-current"
                            style={{ borderRadius: rad.radius }}
                          />
                          {rad.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SECCIÓN 4: TIPOGRAFÍA */}
            {activeSection === 'tipografia' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-base font-bold text-on-surface">Familia Tipográfica</h3>
                  <p className="text-xs text-on-surface-variant">
                    Todas las fuentes están auto-hospedadas por Next.js para funcionar incluso en redes locales sin acceso externo.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {BRANDING_FONTS.map((font) => {
                    const selected = draft.font_family === font.id
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => updateField('font_family', font.id as BrandingFontId)}
                        className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                          selected
                            ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                            : 'border-outline-variant/60 bg-surface-container-low/50 hover:border-primary/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-on-surface" style={{ fontFamily: font.cssStack }}>
                            {font.label}
                          </span>
                          {selected && (
                            <span className="material-symbols-outlined text-primary text-[18px]">check_circle</span>
                          )}
                        </div>
                        <p className="text-[11px] text-on-surface-variant mt-0.5">{font.category}</p>
                        <p
                          className="text-xs text-on-surface mt-2.5 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40"
                          style={{ fontFamily: font.cssStack }}
                        >
                          {font.sample}
                        </p>
                      </button>
                    )
                  })}
                </div>

                <div className="p-4 rounded-xl border border-outline-variant/60 bg-surface-container-low/60 space-y-2.5">
                  <span className="block text-xs font-bold uppercase text-on-surface-variant">
                    Escala de Tamaño de Texto
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'compact', label: 'Compacta (14.5px)', desc: 'Más datos en pantalla' },
                        { id: 'normal', label: 'Estándar (16px)', desc: 'Equilibrio recomendado' },
                        { id: 'comfortable', label: 'Cómoda (17px)', desc: 'Lectura ampliada' },
                      ] as { id: BrandingFontScale; label: string; desc: string }[]
                    ).map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => updateField('font_scale', sc.id)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          draft.font_scale === sc.id
                            ? 'bg-primary text-on-primary border-primary'
                            : 'bg-surface-container-lowest border-outline-variant/60 text-on-surface hover:border-primary/40'
                        }`}
                      >
                        <span className="block text-xs font-bold">{sc.label}</span>
                        <span
                          className={`block text-[10px] mt-0.5 ${
                            draft.font_scale === sc.id ? 'opacity-90' : 'text-on-surface-variant'
                          }`}
                        >
                          {sc.desc}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Zona de acciones inferiores */}
            <div className="pt-4 border-t border-outline-variant/50 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={isPending}
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-error hover:underline cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[16px]">restart_alt</span>
                Restaurar valores originales
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleCancel}
                  className="px-4 py-2 rounded-xl border border-outline-variant text-xs font-bold text-on-surface hover:bg-surface-container cursor-pointer disabled:opacity-50"
                >
                  Descartar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold shadow-xs hover:opacity-95 cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px]">check</span>
                  {isPending ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* COLUMNA DERECHA: VISTA PREVIA EN TIEMPO REAL */}
        <div className="xl:col-span-5 xl:sticky xl:top-20 space-y-3">
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-outline-variant bg-surface-container-low flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[18px]">visibility</span>
                <span className="text-xs font-extrabold uppercase tracking-wider text-on-surface">
                  Vista Previa en Vivo
                </span>
              </div>
              <div className="flex items-center gap-1 bg-surface-container p-0.5 rounded-lg">
                {(
                  [
                    { id: 'dashboard', label: 'App' },
                    { id: 'login', label: 'Login' },
                    { id: 'informe', label: 'Informe' },
                  ] as { id: PreviewTab; label: string }[]
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPreviewTab(t.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      previewTab === t.id
                        ? 'bg-primary text-on-primary'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4" style={{ fontFamily: previewFontStack }}>
              {/* PREVIEW 1: DASHBOARD */}
              {previewTab === 'dashboard' && (
                <div
                  className="rounded-xl border border-outline-variant overflow-hidden shadow-inner relative"
                  style={{
                    backgroundColor: previewIsDark ? '#0f172a' : previewBg,
                    backgroundImage:
                      draft.bg_style === 'image' && draft.app_bg_url
                        ? `url(${draft.app_bg_url})`
                        : undefined,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                >
                  {draft.bg_style === 'image' && draft.app_bg_url && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        backgroundColor: previewIsDark ? '#0f172a' : previewBg,
                        opacity: draft.bg_overlay_opacity / 100,
                      }}
                    />
                  )}
                  <div className="relative flex min-h-[300px]">
                    {/* Mini Sidebar */}
                    <div
                      className="w-16 shrink-0 border-r border-black/10 p-2 flex flex-col items-center justify-between"
                      style={{
                        backgroundColor:
                          draft.sidebar_bg_color && isValidHexColor(draft.sidebar_bg_color)
                            ? draft.sidebar_bg_color
                            : previewIsDark
                              ? 'rgba(15,23,42,0.9)'
                              : 'rgba(255,255,255,0.9)',
                      }}
                    >
                      <div className="w-full space-y-2.5 flex flex-col items-center">
                        <div className="w-12 h-9 bg-white rounded-lg p-1 border border-black/10 flex items-center justify-center overflow-hidden">
                          <img
                            src={draft.logo_url || '/logo-epa.png'}
                            alt="Logo"
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                        <div
                          className="w-9 h-7 rounded-lg flex items-center justify-center"
                          style={{ backgroundColor: `${previewPrimary}22`, color: previewPrimary }}
                        >
                          <span className="material-symbols-outlined text-[16px]">dashboard</span>
                        </div>
                        <div className="w-9 h-7 rounded-lg flex items-center justify-center opacity-50">
                          <span className="material-symbols-outlined text-[16px]">biotech</span>
                        </div>
                        <div className="w-9 h-7 rounded-lg flex items-center justify-center opacity-50">
                          <span className="material-symbols-outlined text-[16px]">assessment</span>
                        </div>
                      </div>
                      <span
                        className="text-[8px] font-bold text-center leading-tight truncate w-full"
                        style={{ color: previewIsDark ? '#cbd5e1' : '#475569' }}
                      >
                        {draft.app_short_name}
                      </span>
                    </div>

                    {/* Mini Header + Content */}
                    <div className="flex-1 flex flex-col min-w-0">
                      <div
                        className="px-3 py-2.5 border-b border-black/10 flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: previewIsDark ? 'rgba(30,41,59,0.88)' : 'rgba(255,255,255,0.88)',
                        }}
                      >
                        <span className="text-sm font-extrabold truncate" style={{ color: previewPrimary }}>
                          {draft.app_name}
                        </span>
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: `${previewSecondary}22`, color: previewSecondary }}
                        >
                          ADMIN
                        </span>
                      </div>

                      <div className="p-3.5 space-y-3 flex-1">
                        <div
                          className="p-3 border border-black/10 shadow-xs space-y-2"
                          style={{
                            backgroundColor: previewIsDark ? '#1e293b' : previewSurface,
                            color: previewIsDark ? '#f1f5f9' : '#1e293b',
                            borderRadius:
                              draft.border_radius === 'sharp'
                                ? '4px'
                                : draft.border_radius === 'pill'
                                  ? '18px'
                                  : '12px',
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold">{draft.company_name}</span>
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md"
                              style={{ backgroundColor: `${previewPrimary}18`, color: previewPrimary }}
                            >
                              {draft.accreditation_text || 'ISO 17025'}
                            </span>
                          </div>
                          <p className="text-[11px] opacity-75">{draft.app_tagline}</p>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <span
                              className="px-3 py-1.5 text-[11px] font-bold shadow-xs"
                              style={{
                                backgroundColor: previewPrimary,
                                color: previewOnPrimary,
                                borderRadius:
                                  draft.border_radius === 'sharp'
                                    ? '3px'
                                    : draft.border_radius === 'pill'
                                      ? '999px'
                                      : '8px',
                              }}
                            >
                              Botón Primario
                            </span>
                            <span
                              className="px-3 py-1.5 text-[11px] font-bold"
                              style={{
                                backgroundColor: previewSecondary,
                                color: getContrastingTextColor(previewSecondary),
                                borderRadius:
                                  draft.border_radius === 'sharp'
                                    ? '3px'
                                    : draft.border_radius === 'pill'
                                      ? '999px'
                                      : '8px',
                              }}
                            >
                              Botón Secundario
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div
                            className="p-2.5 rounded-lg border border-black/10"
                            style={{
                              backgroundColor: previewIsDark ? '#1e293b' : previewSurface,
                              color: previewIsDark ? '#f1f5f9' : '#1e293b',
                            }}
                          >
                            <span className="text-[10px] opacity-70 block">Muestras Activas</span>
                            <span className="text-base font-black" style={{ color: previewPrimary }}>
                              128
                            </span>
                          </div>
                          <div
                            className="p-2.5 rounded-lg border border-black/10"
                            style={{
                              backgroundColor: previewIsDark ? '#1e293b' : previewSurface,
                              color: previewIsDark ? '#f1f5f9' : '#1e293b',
                            }}
                          >
                            <span className="text-[10px] opacity-70 block">Cumplimiento TAT</span>
                            <span className="text-base font-black" style={{ color: previewSecondary }}>
                              98.4%
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PREVIEW 2: LOGIN */}
              {previewTab === 'login' && (
                <div
                  className="rounded-xl border border-outline-variant p-5 flex items-center justify-center relative overflow-hidden min-h-[300px]"
                  style={{
                    backgroundColor: previewIsDark ? '#0f172a' : previewBg,
                    backgroundImage: draft.login_bg_url ? `url(${draft.login_bg_url})` : undefined,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                >
                  {draft.login_bg_url && (
                    <div
                      className="absolute inset-0"
                      style={{
                        backgroundColor: previewIsDark ? '#020617' : '#0f172a',
                        opacity: Math.max(0.25, (100 - draft.bg_overlay_opacity) / 100 + 0.25),
                      }}
                    />
                  )}
                  <div
                    className="relative w-full max-w-[260px] border border-black/15 shadow-lg overflow-hidden"
                    style={{
                      backgroundColor: previewIsDark ? '#1e293b' : previewSurface,
                      color: previewIsDark ? '#f1f5f9' : '#1e293b',
                      borderRadius:
                        draft.border_radius === 'sharp' ? '6px' : draft.border_radius === 'pill' ? '22px' : '14px',
                    }}
                  >
                    <div className="px-4 py-5 text-center" style={{ backgroundColor: previewPrimary }}>
                      <div className="inline-flex bg-white p-1.5 rounded-lg mb-2 shadow-xs">
                        <img
                          src={draft.logo_url || '/logo-epa.png'}
                          alt="Logo Login"
                          className="h-9 max-w-[120px] object-contain"
                        />
                      </div>
                      <p className="text-sm font-extrabold" style={{ color: previewOnPrimary }}>
                        {draft.app_name}
                      </p>
                      <p className="text-[10px] opacity-90 mt-0.5 truncate" style={{ color: previewOnPrimary }}>
                        {draft.company_name}
                      </p>
                    </div>
                    <div className="p-4 space-y-2.5">
                      <p className="text-xs font-bold text-center">{draft.login_welcome_title}</p>
                      <div className="h-7 rounded-md border border-black/15 bg-black/5 px-2 flex items-center text-[10px] opacity-60">
                        usuario@laboratorio.com
                      </div>
                      <div className="h-7 rounded-md border border-black/15 bg-black/5 px-2 flex items-center text-[10px] opacity-60">
                        ••••••••
                      </div>
                      <div
                        className="py-1.5 text-center text-[11px] font-bold rounded-full"
                        style={{ backgroundColor: previewPrimary, color: previewOnPrimary }}
                      >
                        Iniciar Sesión
                      </div>
                      <p className="text-[9px] text-center opacity-70 leading-tight pt-1">
                        {draft.login_notice}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* PREVIEW 3: MEMBRETE DE INFORME OFICIAL */}
              {previewTab === 'informe' && (
                <div className="rounded-xl border border-outline-variant bg-white text-black p-4 space-y-3 min-h-[300px]">
                  <div className="border border-black grid grid-cols-12 text-center items-center">
                    <div className="col-span-3 border-r border-black p-2 flex items-center justify-center">
                      <img
                        src={draft.logo_url || '/logo-epa.png'}
                        alt="Logo Informe"
                        className="max-h-12 max-w-full object-contain"
                      />
                    </div>
                    <div className="col-span-6 border-r border-black p-2 text-[9px] leading-tight">
                      <p className="font-extrabold uppercase">{draft.company_name}</p>
                      {draft.company_nit && <p className="font-bold">NIT: {draft.company_nit}</p>}
                      {draft.company_address && <p>{draft.company_address}</p>}
                      <p>
                        {[draft.company_email, draft.company_phone].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <div className="col-span-3 text-[8px] text-left font-bold">
                      <div className="border-b border-black p-1 bg-gray-100">CÓDIGO: INF-001</div>
                      <div className="border-b border-black p-1 bg-gray-100">VERSIÓN: 01</div>
                      <div className="p-1 bg-gray-100">{draft.accreditation_text || 'ISO 17025'}</div>
                    </div>
                  </div>
                  <div
                    className="text-center text-[10px] font-bold py-1 uppercase border border-black"
                    style={{ backgroundColor: `${previewPrimary}18`, color: '#111827' }}
                  >
                    INFORME DE RESULTADOS — {draft.app_name}
                  </div>
                  <div className="space-y-1.5 pt-2">
                    <div className="h-3 bg-gray-100 rounded w-full" />
                    <div className="h-3 bg-gray-100 rounded w-5/6" />
                    <div className="h-3 bg-gray-100 rounded w-4/6" />
                  </div>
                  <div className="pt-8 border-t border-dashed border-gray-300 text-center text-[9px] text-gray-600">
                    <p className="font-bold">{draft.report_footer_text}</p>
                    {draft.company_website && <p>{draft.company_website}</p>}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 text-xs text-on-surface-variant space-y-1">
            <p className="font-bold text-primary flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">verified_user</span>
              Listo para despliegues multi-cliente
            </p>
            <p>
              Todos estos valores quedan guardados en la base de datos de cada cliente. Al instalar la app en un nuevo servidor local, el Administrador configura aquí su propia marca sin tocar una sola línea de código.
            </p>
          </div>
        </div>
      </div>
    </form>
  )
}
