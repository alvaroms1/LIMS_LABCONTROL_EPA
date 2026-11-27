'use client'

import React from 'react'
import { useBranding } from '@/contexts/BrandingContext'

export default function HeaderBrandTitle() {
  const { branding } = useBranding()
  return (
    <h1 className="font-headline-md text-headline-md font-bold text-primary shrink-0">
      {branding.app_name}
    </h1>
  )
}
