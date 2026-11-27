export type BrandingFontId =
  | 'inter'
  | 'plus-jakarta'
  | 'roboto'
  | 'poppins'
  | 'ibm-plex'
  | 'montserrat'
  | 'system'

export type BrandingColorMode = 'system' | 'light' | 'dark'
export type BrandingRadiusStyle = 'sharp' | 'rounded' | 'pill'
export type BrandingBgStyle = 'gradient' | 'solid' | 'image'
export type BrandingFontScale = 'compact' | 'normal' | 'comfortable'

export interface BrandingConfig {
  app_name: string
  app_short_name: string
  app_tagline: string
  company_name: string
  company_nit: string
  company_address: string
  company_phone: string
  company_email: string
  company_website: string
  accreditation_text: string
  report_footer_text: string
  login_welcome_title: string
  login_notice: string
  logo_url: string
  logo_dark_url: string
  favicon_url: string
  login_bg_url: string
  app_bg_url: string
  bg_style: BrandingBgStyle
  bg_overlay_opacity: number
  primary_color: string
  secondary_color: string
  background_color: string
  surface_color: string
  sidebar_bg_color: string
  color_mode: BrandingColorMode
  border_radius: BrandingRadiusStyle
  font_family: BrandingFontId
  font_scale: BrandingFontScale
  updated_at?: string
  updated_by_name?: string
}

export const DEFAULT_BRANDING: BrandingConfig = {
  app_name: 'Control-Lab EPActg',
  app_short_name: 'Control-Lab v3.0',
  app_tagline: 'Sistema de Gestión de Laboratorio ISO/IEC 17025',
  company_name: 'Establecimiento Público Ambiental EPA Cartagena',
  company_nit: '806.013.999 - 2',
  company_address: 'Brr. Manga 4ta Avenida Calle 28 #27-05 Edificio Seaport - Cartagena de Indias',
  company_phone: '',
  company_email: 'laboratorio@epacartagena.gov.co',
  company_website: 'https://epacartagena.gov.co',
  accreditation_text: 'ISO/IEC 17025:2017',
  report_footer_text: 'Autenticidad validada en Control-Lab EPActg',
  login_welcome_title: '¡Bienvenido a Control-Lab!',
  login_notice: 'Sistema restringido a personal autorizado: Administradores, Coordinadores, Analistas y Supervisores.',
  logo_url: '/logo-epa.png',
  logo_dark_url: '',
  favicon_url: '',
  login_bg_url: '',
  app_bg_url: '',
  bg_style: 'gradient',
  bg_overlay_opacity: 88,
  primary_color: '#059669',
  secondary_color: '#0ea5e9',
  background_color: '#f8fafc',
  surface_color: '#ffffff',
  sidebar_bg_color: '',
  color_mode: 'system',
  border_radius: 'rounded',
  font_family: 'inter',
  font_scale: 'normal',
}

export interface BrandingFontOption {
  id: BrandingFontId
  label: string
  category: string
  cssStack: string
  sample: string
}

export const BRANDING_FONTS: BrandingFontOption[] = [
  {
    id: 'inter',
    label: 'Inter',
    category: 'Técnica y equilibrada (Original)',
    cssStack: 'var(--font-inter-var), "Inter", system-ui, sans-serif',
    sample: 'ISO/IEC 17025 · 0.045 mg/L',
  },
  {
    id: 'plus-jakarta',
    label: 'Plus Jakarta Sans',
    category: 'Moderna y corporativa',
    cssStack: 'var(--font-jakarta-var), "Plus Jakarta Sans", system-ui, sans-serif',
    sample: 'Gestión Analítica Empresarial',
  },
  {
    id: 'ibm-plex',
    label: 'IBM Plex Sans',
    category: 'Científica y de laboratorio',
    cssStack: 'var(--font-ibm-plex-var), "IBM Plex Sans", system-ui, sans-serif',
    sample: 'pH 7.42 · Conductividad 412 µS/cm',
  },
  {
    id: 'roboto',
    label: 'Roboto',
    category: 'Industrial y alta legibilidad',
    cssStack: 'var(--font-roboto-var), "Roboto", system-ui, sans-serif',
    sample: 'Control de Calidad y Metrología',
  },
  {
    id: 'poppins',
    label: 'Poppins',
    category: 'Geométrica y amigable',
    cssStack: 'var(--font-poppins-var), "Poppins", system-ui, sans-serif',
    sample: 'Laboratorio Ambiental Certificado',
  },
  {
    id: 'montserrat',
    label: 'Montserrat',
    category: 'Institucional y sobresaliente',
    cssStack: 'var(--font-montserrat-var), "Montserrat", system-ui, sans-serif',
    sample: 'INFORME DE RESULTADOS OFICIAL',
  },
  {
    id: 'system',
    label: 'Fuente del Sistema (Offline)',
    category: '100% nativa sin descargas externas',
    cssStack: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    sample: 'Rendimiento máximo en red local',
  },
]

export interface BrandingPreset {
  id: string
  name: string
  description: string
  primary_color: string
  secondary_color: string
  background_color: string
  surface_color: string
  sidebar_bg_color: string
}

export const BRANDING_PRESETS: BrandingPreset[] = [
  {
    id: 'epa-emerald',
    name: 'Esmeralda Ambiental',
    description: 'Paleta original orientada a laboratorios ambientales',
    primary_color: '#059669',
    secondary_color: '#0ea5e9',
    background_color: '#f8fafc',
    surface_color: '#ffffff',
    sidebar_bg_color: '',
  },
  {
    id: 'clinical-blue',
    name: 'Azul Científico',
    description: 'Estilo clínico, farmacéutico y metrología',
    primary_color: '#1d4ed8',
    secondary_color: '#06b6d4',
    background_color: '#f8fafc',
    surface_color: '#ffffff',
    sidebar_bg_color: '',
  },
  {
    id: 'teal-amber',
    name: 'Petróleo & Ámbar',
    description: 'Laboratorios industriales, aguas y suelos',
    primary_color: '#0f766e',
    secondary_color: '#d97706',
    background_color: '#f7f9f8',
    surface_color: '#ffffff',
    sidebar_bg_color: '',
  },
  {
    id: 'indigo-corp',
    name: 'Índigo Corporativo',
    description: 'Consultoras ambientales y grupos empresariales',
    primary_color: '#4338ca',
    secondary_color: '#0891b2',
    background_color: '#f8f9fc',
    surface_color: '#ffffff',
    sidebar_bg_color: '',
  },
  {
    id: 'slate-exec',
    name: 'Pizarra Ejecutiva',
    description: 'Minimalista, sobrio y de alto contraste',
    primary_color: '#334155',
    secondary_color: '#0284c7',
    background_color: '#f8fafc',
    surface_color: '#ffffff',
    sidebar_bg_color: '',
  },
]

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim())
}

export function normalizeHex(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toLowerCase() : fallback
}

export function sanitizeAssetUrl(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (!trimmed) return ''
  // Evitar inyección CSS/HTML
  if (/["'<>()\n\r;]/.test(trimmed)) return fallback
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    /^data:image\/(png|jpeg|jpg|webp|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  ) {
    return trimmed
  }
  return fallback
}

export function sanitizeBrandingConfig(input: Partial<BrandingConfig> | null | undefined): BrandingConfig {
  const src = input || {}
  const validFonts = new Set<BrandingFontId>(BRANDING_FONTS.map((f) => f.id))
  const validModes = new Set<BrandingColorMode>(['system', 'light', 'dark'])
  const validRadii = new Set<BrandingRadiusStyle>(['sharp', 'rounded', 'pill'])
  const validBgStyles = new Set<BrandingBgStyle>(['gradient', 'solid', 'image'])
  const validScales = new Set<BrandingFontScale>(['compact', 'normal', 'comfortable'])

  const str = (v: unknown, fb: string, max = 240) => {
    if (typeof v !== 'string') return fb
    const cleaned = v.trim().slice(0, max)
    return cleaned
  }

  const rawOpacity = Number(src.bg_overlay_opacity)
  const bgOverlayOpacity = Number.isFinite(rawOpacity)
    ? Math.max(0, Math.min(98, Math.round(rawOpacity)))
    : DEFAULT_BRANDING.bg_overlay_opacity

  const sidebarBg = typeof src.sidebar_bg_color === 'string' && src.sidebar_bg_color.trim()
    ? normalizeHex(src.sidebar_bg_color, '')
    : ''

  return {
    app_name: str(src.app_name, DEFAULT_BRANDING.app_name, 80) || DEFAULT_BRANDING.app_name,
    app_short_name: str(src.app_short_name, DEFAULT_BRANDING.app_short_name, 40) || DEFAULT_BRANDING.app_short_name,
    app_tagline: str(src.app_tagline, DEFAULT_BRANDING.app_tagline, 160),
    company_name: str(src.company_name, DEFAULT_BRANDING.company_name, 160) || DEFAULT_BRANDING.company_name,
    company_nit: str(src.company_nit, DEFAULT_BRANDING.company_nit, 60),
    company_address: str(src.company_address, DEFAULT_BRANDING.company_address, 220),
    company_phone: str(src.company_phone, DEFAULT_BRANDING.company_phone, 60),
    company_email: str(src.company_email, DEFAULT_BRANDING.company_email, 140),
    company_website: str(src.company_website, DEFAULT_BRANDING.company_website, 160),
    accreditation_text: str(src.accreditation_text, DEFAULT_BRANDING.accreditation_text, 80),
    report_footer_text: str(src.report_footer_text, DEFAULT_BRANDING.report_footer_text, 180),
    login_welcome_title: str(src.login_welcome_title, DEFAULT_BRANDING.login_welcome_title, 100) || DEFAULT_BRANDING.login_welcome_title,
    login_notice: str(src.login_notice, DEFAULT_BRANDING.login_notice, 260),
    logo_url: sanitizeAssetUrl(src.logo_url, DEFAULT_BRANDING.logo_url) || DEFAULT_BRANDING.logo_url,
    logo_dark_url: sanitizeAssetUrl(src.logo_dark_url, ''),
    favicon_url: sanitizeAssetUrl(src.favicon_url, ''),
    login_bg_url: sanitizeAssetUrl(src.login_bg_url, ''),
    app_bg_url: sanitizeAssetUrl(src.app_bg_url, ''),
    bg_style: validBgStyles.has(src.bg_style as BrandingBgStyle) ? (src.bg_style as BrandingBgStyle) : DEFAULT_BRANDING.bg_style,
    bg_overlay_opacity: bgOverlayOpacity,
    primary_color: normalizeHex(src.primary_color, DEFAULT_BRANDING.primary_color),
    secondary_color: normalizeHex(src.secondary_color, DEFAULT_BRANDING.secondary_color),
    background_color: normalizeHex(src.background_color, DEFAULT_BRANDING.background_color),
    surface_color: normalizeHex(src.surface_color, DEFAULT_BRANDING.surface_color),
    sidebar_bg_color: sidebarBg,
    color_mode: validModes.has(src.color_mode as BrandingColorMode) ? (src.color_mode as BrandingColorMode) : DEFAULT_BRANDING.color_mode,
    border_radius: validRadii.has(src.border_radius as BrandingRadiusStyle) ? (src.border_radius as BrandingRadiusStyle) : DEFAULT_BRANDING.border_radius,
    font_family: validFonts.has(src.font_family as BrandingFontId) ? (src.font_family as BrandingFontId) : DEFAULT_BRANDING.font_family,
    font_scale: validScales.has(src.font_scale as BrandingFontScale) ? (src.font_scale as BrandingFontScale) : DEFAULT_BRANDING.font_scale,
    updated_at: typeof src.updated_at === 'string' ? src.updated_at : undefined,
    updated_by_name: typeof src.updated_by_name === 'string' ? src.updated_by_name : undefined,
  }
}

// --- Utilidades de color (RGB / luminancia WCAG / mezcla) ---

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ]
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  )
}

export function mixHex(hexA: string, hexB: string, weightA: number): string {
  const [r1, g1, b1] = hexToRgb(hexA)
  const [r2, g2, b2] = hexToRgb(hexB)
  const w = Math.max(0, Math.min(1, weightA))
  return rgbToHex(
    r1 * w + r2 * (1 - w),
    g1 * w + g2 * (1 - w),
    b1 * w + b2 * (1 - w)
  )
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function getContrastingTextColor(bgHex: string): string {
  return relativeLuminance(bgHex) > 0.42 ? '#0f172a' : '#ffffff'
}

export function getFontCssStack(fontId: BrandingFontId): string {
  return BRANDING_FONTS.find((f) => f.id === fontId)?.cssStack || BRANDING_FONTS[0].cssStack
}

function getLightPaletteCss(c: BrandingConfig): string {
  const primary = normalizeHex(c.primary_color, DEFAULT_BRANDING.primary_color)
  const secondary = normalizeHex(c.secondary_color, DEFAULT_BRANDING.secondary_color)
  const bg = normalizeHex(c.background_color, DEFAULT_BRANDING.background_color)
  const surface = normalizeHex(c.surface_color, DEFAULT_BRANDING.surface_color)

  const onPrimary = getContrastingTextColor(primary)
  const primaryContainer = mixHex(primary, '#ffffff', 0.16)
  const onPrimaryContainer = mixHex(primary, '#000000', 0.45)
  const primaryFixed = mixHex(primary, '#ffffff', 0.25)

  const onSecondary = getContrastingTextColor(secondary)
  const secondaryContainer = mixHex(secondary, '#ffffff', 0.16)
  const onSecondaryContainer = mixHex(secondary, '#000000', 0.45)

  const surfaceLow = mixHex(bg, surface, 0.75)
  const surfaceContainer = mixHex(bg, '#cbd5e1', 0.82)
  const surfaceHigh = mixHex(bg, '#cbd5e1', 0.6)
  const gradientEnd = mixHex(bg, primary, 0.94)
  const gradientBg =
    c.bg_style === 'solid'
      ? bg
      : `linear-gradient(135deg, ${bg} 0%, ${gradientEnd} 100%)`

  const sidebarBg = c.sidebar_bg_color ? normalizeHex(c.sidebar_bg_color, '') : ''

  return `
  color-scheme: light;
  --color-primary: ${primary};
  --color-on-primary: ${onPrimary};
  --color-primary-container: ${primaryContainer};
  --color-on-primary-container: ${onPrimaryContainer};
  --color-primary-fixed: ${primaryFixed};
  --color-secondary: ${secondary};
  --color-on-secondary: ${onSecondary};
  --color-secondary-container: ${secondaryContainer};
  --color-on-secondary-container: ${onSecondaryContainer};
  --color-background: ${bg};
  --color-on-background: #0f172a;
  --color-surface: ${surface};
  --color-on-surface: #1e293b;
  --color-surface-variant: ${surfaceContainer};
  --color-on-surface-variant: #475569;
  --color-outline: #94a3b8;
  --color-outline-variant: #cbd5e1;
  --color-surface-container-lowest: ${surface};
  --color-surface-container-low: ${surfaceLow};
  --color-surface-container: ${surfaceContainer};
  --color-surface-container-high: ${surfaceHigh};
  --color-surface-container-highest: #cbd5e1;
  --gradient-bg: ${gradientBg};
  ${sidebarBg ? `--branding-sidebar-bg: ${sidebarBg};` : '--branding-sidebar-bg: rgba(255, 255, 255, 0.72);'}
`
}

function getDarkPaletteCss(c: BrandingConfig): string {
  const primaryBase = normalizeHex(c.primary_color, DEFAULT_BRANDING.primary_color)
  const secondaryBase = normalizeHex(c.secondary_color, DEFAULT_BRANDING.secondary_color)

  // En modo oscuro iluminamos ligeramente el primario/secundario para garantizar contraste AA
  const primaryDark = relativeLuminance(primaryBase) < 0.25 ? mixHex(primaryBase, '#ffffff', 0.68) : primaryBase
  const onPrimaryDark = getContrastingTextColor(primaryDark)
  const primaryContainerDark = mixHex(primaryBase, '#020617', 0.55)
  const onPrimaryContainerDark = mixHex(primaryBase, '#ffffff', 0.22)
  const primaryFixedDark = mixHex(primaryBase, '#ffffff', 0.3)

  const secondaryDark = relativeLuminance(secondaryBase) < 0.25 ? mixHex(secondaryBase, '#ffffff', 0.68) : secondaryBase
  const onSecondaryDark = getContrastingTextColor(secondaryDark)
  const secondaryContainerDark = mixHex(secondaryBase, '#020617', 0.55)
  const onSecondaryContainerDark = mixHex(secondaryBase, '#ffffff', 0.22)

  const gradientBg =
    c.bg_style === 'solid'
      ? '#0f172a'
      : `linear-gradient(135deg, #0f172a 0%, ${mixHex('#020617', primaryBase, 0.92)} 100%)`

  const sidebarBg = c.sidebar_bg_color ? normalizeHex(c.sidebar_bg_color, '') : ''

  return `
  color-scheme: dark;
  --color-primary: ${primaryDark};
  --color-on-primary: ${onPrimaryDark};
  --color-primary-container: ${primaryContainerDark};
  --color-on-primary-container: ${onPrimaryContainerDark};
  --color-primary-fixed: ${primaryFixedDark};
  --color-secondary: ${secondaryDark};
  --color-on-secondary: ${onSecondaryDark};
  --color-secondary-container: ${secondaryContainerDark};
  --color-on-secondary-container: ${onSecondaryContainerDark};
  --color-background: #0f172a;
  --color-on-background: #f8fafc;
  --color-surface: #1e293b;
  --color-on-surface: #f1f5f9;
  --color-surface-variant: #334155;
  --color-on-surface-variant: #cbd5e1;
  --color-outline: #64748b;
  --color-outline-variant: #475569;
  --color-surface-container-lowest: #0b1220;
  --color-surface-container-low: #0f172a;
  --color-surface-container: #1e293b;
  --color-surface-container-high: #334155;
  --color-surface-container-highest: #475569;
  --gradient-bg: ${gradientBg};
  ${sidebarBg ? `--branding-sidebar-bg: ${sidebarBg};` : '--branding-sidebar-bg: rgba(15, 23, 42, 0.72);'}
`
}

export function buildBrandingStyleSheet(config: BrandingConfig): string {
  const c = sanitizeBrandingConfig(config)
  const fontStack = getFontCssStack(c.font_family)

  const radiusVars =
    c.border_radius === 'sharp'
      ? '--radius-lg: 0.125rem; --radius-xl: 0.25rem; --radius-full: 0.375rem;'
      : c.border_radius === 'pill'
        ? '--radius-lg: 0.5rem; --radius-xl: 1rem; --radius-full: 1.5rem;'
        : '--radius-lg: 0.25rem; --radius-xl: 0.5rem; --radius-full: 0.75rem;'

  const baseFontSize =
    c.font_scale === 'compact' ? '14.5px' : c.font_scale === 'comfortable' ? '17px' : '16px'

  const sharedVars = `
  --font-app: ${fontStack};
  --font-inter: ${fontStack};
  --font-headline-lg: ${fontStack};
  --font-headline-md: ${fontStack};
  --font-headline-sm: ${fontStack};
  --font-body-lg: ${fontStack};
  --font-body-md: ${fontStack};
  --font-body-sm: ${fontStack};
  --font-label-md: ${fontStack};
  --font-display-lg: ${fontStack};
  ${radiusVars}
`

  const lightVars = getLightPaletteCss(c)
  const darkVars = getDarkPaletteCss(c)

  let paletteRules = ''
  if (c.color_mode === 'light') {
    paletteRules = `
:root { ${sharedVars} ${lightVars} }
@media (prefers-color-scheme: dark) { :root { ${lightVars} } }
`
  } else if (c.color_mode === 'dark') {
    paletteRules = `
:root { ${sharedVars} ${darkVars} }
@media (prefers-color-scheme: light) { :root { ${darkVars} } }
`
  } else {
    paletteRules = `
:root { ${sharedVars} ${lightVars} }
@media (prefers-color-scheme: dark) { :root { ${darkVars} } }
`
  }

  return `
${paletteRules}
html { font-size: ${baseFontSize}; }
body { font-family: var(--font-app) !important; }
`
}
