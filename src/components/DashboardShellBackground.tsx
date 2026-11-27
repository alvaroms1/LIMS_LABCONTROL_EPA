'use client'

import React from 'react'
import { useBranding } from '@/contexts/BrandingContext'

export default function DashboardShellBackground({ children }: { children: React.ReactNode }) {
  const { branding } = useBranding()
  const hasImageBg = branding.bg_style === 'image' && Boolean(branding.app_bg_url)

  return (
    <div
      className="relative min-h-screen"
      style={
        hasImageBg
          ? {
              backgroundImage: `url(${branding.app_bg_url})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundAttachment: 'fixed',
            }
          : { background: 'var(--gradient-bg)' }
      }
    >
      {hasImageBg && (
        <div
          aria-hidden
          className="fixed inset-0 pointer-events-none z-0"
          style={{
            backgroundColor: 'var(--color-background)',
            opacity: branding.bg_overlay_opacity / 100,
          }}
        />
      )}
      <div className="relative z-[1]">{children}</div>
    </div>
  )
}
