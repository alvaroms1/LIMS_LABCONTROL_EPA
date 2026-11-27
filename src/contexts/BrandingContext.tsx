'use client'

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  BrandingConfig,
  DEFAULT_BRANDING,
  buildBrandingStyleSheet,
  sanitizeBrandingConfig,
} from '@/utils/brandingConfig'

interface BrandingContextValue {
  /** Configuración efectiva actualmente visible (incluye vista previa si está activa) */
  branding: BrandingConfig
  /** Configuración persistida oficialmente en servidor */
  savedBranding: BrandingConfig
  isPreviewing: boolean
  setSavedBranding: (next: BrandingConfig) => void
  setLivePreview: (draft: BrandingConfig | null) => void
}

const BrandingContext = createContext<BrandingContextValue>({
  branding: DEFAULT_BRANDING,
  savedBranding: DEFAULT_BRANDING,
  isPreviewing: false,
  setSavedBranding: () => {},
  setLivePreview: () => {},
})

export function BrandingProvider({
  initialBranding,
  children,
}: {
  initialBranding: BrandingConfig
  children: React.ReactNode
}) {
  const [savedBranding, setSavedBrandingState] = useState<BrandingConfig>(() =>
    sanitizeBrandingConfig(initialBranding)
  )
  const [previewBranding, setPreviewBranding] = useState<BrandingConfig | null>(null)

  useEffect(() => {
    setSavedBrandingState(sanitizeBrandingConfig(initialBranding))
  }, [initialBranding])

  const effectiveBranding = previewBranding || savedBranding

  const setSavedBranding = useCallback((next: BrandingConfig) => {
    const clean = sanitizeBrandingConfig(next)
    setSavedBrandingState(clean)
    setPreviewBranding(null)
  }, [])

  const setLivePreview = useCallback((draft: BrandingConfig | null) => {
    setPreviewBranding(draft ? sanitizeBrandingConfig(draft) : null)
  }, [])

  // Sincroniza dinámicamente la hoja de estilos de Marca Blanca en <head> y data-theme en <html>
  useEffect(() => {
    const css = buildBrandingStyleSheet(effectiveBranding)
    let styleTag = document.getElementById('lims-branding-theme') as HTMLStyleElement | null
    if (!styleTag) {
      styleTag = document.createElement('style')
      styleTag.id = 'lims-branding-theme'
      document.head.appendChild(styleTag)
    }
    styleTag.textContent = css
    document.documentElement.setAttribute('data-theme', effectiveBranding.color_mode)

    if (effectiveBranding.app_name) {
      document.title = effectiveBranding.app_name
    }

    if (effectiveBranding.favicon_url) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"][data-branding="true"]')
      if (!link) {
        link = document.createElement('link')
        link.rel = 'icon'
        link.setAttribute('data-branding', 'true')
        document.head.appendChild(link)
      }
      link.href = effectiveBranding.favicon_url
    }
  }, [effectiveBranding])

  const value = useMemo(
    () => ({
      branding: effectiveBranding,
      savedBranding,
      isPreviewing: previewBranding !== null,
      setSavedBranding,
      setLivePreview,
    }),
    [effectiveBranding, savedBranding, previewBranding, setSavedBranding, setLivePreview]
  )

  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>
}

export function useBranding() {
  return useContext(BrandingContext)
}
