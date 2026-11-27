'use client'

import React, { useState } from 'react'
import { BrandingConfig } from '@/utils/brandingConfig'
import AuditoriaViewer from './AuditoriaViewer'
import WhiteLabelConfigurator from './WhiteLabelConfigurator'

type ConfigTab = 'marca-blanca' | 'auditoria'

export default function ConfiguracionClient({
  initialBranding,
  initialLogs,
  initialTab = 'marca-blanca',
}: {
  initialBranding: BrandingConfig
  initialLogs: any[]
  initialTab?: ConfigTab
}) {
  const [activeTab, setActiveTab] = useState<ConfigTab>(initialTab)

  return (
    <div className="flex flex-col gap-5 h-full">
      {/* Selector de pestañas del módulo de Configuración (Solo Admin) */}
      <div
        role="tablist"
        aria-label="Pestañas de Configuración del Sistema"
        className="flex flex-wrap items-center gap-2 bg-surface-container-lowest p-2 rounded-2xl border border-outline-variant shadow-xs w-fit"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'marca-blanca'}
          onClick={() => setActiveTab('marca-blanca')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'marca-blanca'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">palette</span>
          Marca Blanca e Identidad Visual
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'auditoria'}
          onClick={() => setActiveTab('auditoria')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
            activeTab === 'auditoria'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">history</span>
          Bitácora de Eliminaciones
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
              activeTab === 'auditoria'
                ? 'bg-white/20 text-on-primary'
                : 'bg-surface-container text-on-surface-variant'
            }`}
          >
            {initialLogs.length}
          </span>
        </button>
      </div>

      {activeTab === 'marca-blanca' ? (
        <WhiteLabelConfigurator initialConfig={initialBranding} />
      ) : (
        <AuditoriaViewer initialLogs={initialLogs} />
      )}
    </div>
  )
}
