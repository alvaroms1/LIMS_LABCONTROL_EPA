import { cache } from 'react'
import { getLimsAdminClient } from '@/utils/limsStore'
import {
  BrandingConfig,
  DEFAULT_BRANDING,
  sanitizeBrandingConfig,
} from '@/utils/brandingConfig'

export const BRANDING_AUDIT_ACTION = 'LIMS_ENTITY:sys_branding'
export const BRANDING_RECORD_CODE = 'BRANDING-DEFAULT'

/**
 * Obtiene la configuración activa de Marca Blanca (White-Label).
 * Usa React `cache()` para deduplicar lecturas dentro de la misma petición SSR
 * (ej. entre `generateMetadata`, `RootLayout`, `Header` y `LoginPage`).
 *
 * Estrategia resiliente:
 * 1) Consulta `public.configuracion_marca_blanca` (tabla oficial de la migración).
 * 2) Si la tabla aún no ha sido creada en el proyecto Supabase actual, lee el último
 *    registro `LIMS_ENTITY:sys_branding` desde `public.auditoria_resultados`.
 * 3) Si tampoco existe registro personalizado, devuelve `DEFAULT_BRANDING`.
 */
export const getBrandingConfig = cache(async (): Promise<BrandingConfig> => {
  try {
    const adminSupabase = getLimsAdminClient()

    const { data: tableRow, error: tableErr } = await adminSupabase
      .from('configuracion_marca_blanca')
      .select('*')
      .eq('id', 'default')
      .maybeSingle()

    if (!tableErr && tableRow) {
      return sanitizeBrandingConfig({
        ...tableRow,
        updated_by_name: tableRow.extra_config?.updated_by_name,
      })
    }

    // Fallback automático a public.auditoria_resultados (funciona sin requerir migración previa)
    const { data: auditRows, error: auditErr } = await adminSupabase
      .from('auditoria_resultados')
      .select('detalles, usuario_nombre, created_at')
      .eq('accion', BRANDING_AUDIT_ACTION)
      .order('created_at', { ascending: false })
      .limit(1)

    if (!auditErr && auditRows && auditRows.length > 0) {
      const latest = auditRows[0]
      const detalles = (latest.detalles || {}) as Partial<BrandingConfig>
      return sanitizeBrandingConfig({
        ...detalles,
        updated_at: detalles.updated_at || latest.created_at,
        updated_by_name: detalles.updated_by_name || latest.usuario_nombre,
      })
    }
  } catch (err) {
    console.error('Error cargando configuración de Marca Blanca:', err)
  }

  return DEFAULT_BRANDING
})
