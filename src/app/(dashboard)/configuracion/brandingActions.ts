'use server'

import crypto from 'crypto'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { getLimsAdminClient } from '@/utils/limsStore'
import {
  BrandingConfig,
  DEFAULT_BRANDING,
  sanitizeBrandingConfig,
} from '@/utils/brandingConfig'
import { BRANDING_AUDIT_ACTION, BRANDING_RECORD_CODE } from '@/utils/brandingServer'

interface AdminActor {
  id: string
  nombre: string
  rol: string
}

/**
 * Verifica obligatoriamente en el servidor que la sesión activa pertenezca
 * exclusivamente al rol `admin` (ningún otro rol puede invocar estas acciones).
 */
async function assertAdminActor(): Promise<{ ok: true; actor: AdminActor } | { ok: false; error: string }> {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()

  if (authError || !user) {
    return { ok: false, error: 'Sesión no válida. Inicia sesión como Administrador.' }
  }

  const adminSupabase = getLimsAdminClient()
  const { data: profile } = await adminSupabase
    .from('usuarios')
    .select('id, nombre_completo, rol')
    .eq('id', user.id)
    .single()

  const role = (profile?.rol || '').toLowerCase()
  if (role !== 'admin') {
    return {
      ok: false,
      error: 'Acceso denegado: solo el Administrador del sistema puede modificar la Marca Blanca.',
    }
  }

  return {
    ok: true,
    actor: {
      id: user.id,
      nombre: profile?.nombre_completo || user.email || 'Administrador',
      rol: role,
    },
  }
}

async function persistBranding(
  sanitized: BrandingConfig,
  actor: AdminActor
): Promise<{ success: boolean; storageMode: 'table_and_audit' | 'audit_fallback'; error?: string }> {
  const adminSupabase = getLimsAdminClient()
  const nowIso = new Date().toISOString()

  const payloadWithMeta: BrandingConfig = {
    ...sanitized,
    updated_at: nowIso,
    updated_by_name: actor.nombre,
  }

  // 1) Intentar guardar en la tabla dedicada `configuracion_marca_blanca` si existe
  let savedToTable = false
  const { error: upsertError } = await adminSupabase
    .from('configuracion_marca_blanca')
    .upsert(
      {
        id: 'default',
        app_name: sanitized.app_name,
        app_short_name: sanitized.app_short_name,
        app_tagline: sanitized.app_tagline,
        company_name: sanitized.company_name,
        company_nit: sanitized.company_nit,
        company_address: sanitized.company_address,
        company_phone: sanitized.company_phone,
        company_email: sanitized.company_email,
        company_website: sanitized.company_website,
        accreditation_text: sanitized.accreditation_text,
        report_footer_text: sanitized.report_footer_text,
        login_welcome_title: sanitized.login_welcome_title,
        login_notice: sanitized.login_notice,
        logo_url: sanitized.logo_url,
        logo_dark_url: sanitized.logo_dark_url,
        favicon_url: sanitized.favicon_url,
        login_bg_url: sanitized.login_bg_url,
        app_bg_url: sanitized.app_bg_url,
        bg_style: sanitized.bg_style,
        bg_overlay_opacity: sanitized.bg_overlay_opacity,
        primary_color: sanitized.primary_color,
        secondary_color: sanitized.secondary_color,
        background_color: sanitized.background_color,
        surface_color: sanitized.surface_color,
        sidebar_bg_color: sanitized.sidebar_bg_color,
        color_mode: sanitized.color_mode,
        border_radius: sanitized.border_radius,
        font_family: sanitized.font_family,
        font_scale: sanitized.font_scale,
        extra_config: { updated_by_name: actor.nombre },
        updated_by: actor.id,
        updated_at: nowIso,
      },
      { onConflict: 'id' }
    )

  if (!upsertError) {
    savedToTable = true
  }

  // 2) Registrar siempre en `auditoria_resultados` (trazabilidad forense ISO 17025 + fallback sin migración)
  const firma = `SHA256:${crypto
    .createHash('sha256')
    .update(`${BRANDING_AUDIT_ACTION}|${nowIso}|${JSON.stringify(payloadWithMeta)}`)
    .digest('hex')}`

  const { error: auditErr } = await adminSupabase.from('auditoria_resultados').insert({
    id_monitoreo: BRANDING_RECORD_CODE,
    usuario_id: actor.id,
    usuario_nombre: actor.nombre,
    usuario_rol: actor.rol,
    accion: BRANDING_AUDIT_ACTION,
    detalles: payloadWithMeta,
    firma_digital: firma,
    created_at: nowIso,
  })

  if (!savedToTable && auditErr) {
    return {
      success: false,
      storageMode: 'audit_fallback',
      error: auditErr.message || upsertError?.message || 'No se pudo guardar la configuración.',
    }
  }

  revalidatePath('/', 'layout')
  return {
    success: true,
    storageMode: savedToTable ? 'table_and_audit' : 'audit_fallback',
  }
}

export async function saveBrandingConfigAction(rawConfig: Partial<BrandingConfig>) {
  const auth = await assertAdminActor()
  if (!auth.ok) return { success: false, error: auth.error }

  const sanitized = sanitizeBrandingConfig(rawConfig)
  const result = await persistBranding(sanitized, auth.actor)

  if (!result.success) {
    return { success: false, error: result.error }
  }

  return {
    success: true,
    config: {
      ...sanitized,
      updated_at: new Date().toISOString(),
      updated_by_name: auth.actor.nombre,
    },
    storageMode: result.storageMode,
  }
}

export async function resetBrandingConfigAction() {
  const auth = await assertAdminActor()
  if (!auth.ok) return { success: false, error: auth.error }

  const result = await persistBranding(DEFAULT_BRANDING, auth.actor)
  if (!result.success) {
    return { success: false, error: result.error }
  }

  return {
    success: true,
    config: {
      ...DEFAULT_BRANDING,
      updated_at: new Date().toISOString(),
      updated_by_name: auth.actor.nombre,
    },
  }
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
  'image/x-icon',
  'image/vnd.microsoft.icon',
])

const MAX_ASSET_BYTES = 4 * 1024 * 1024 // 4 MB

export async function uploadBrandingAssetAction(formData: FormData) {
  const auth = await assertAdminActor()
  if (!auth.ok) return { success: false, error: auth.error }

  const file = formData.get('file') as File | null
  const slot = String(formData.get('slot') || 'asset').replace(/[^a-z0-9_-]/gi, '').slice(0, 32)

  if (!file || file.size === 0) {
    return { success: false, error: 'Selecciona un archivo de imagen válido.' }
  }

  if (file.size > MAX_ASSET_BYTES) {
    return { success: false, error: 'El archivo supera el límite máximo de 4 MB.' }
  }

  if (file.type && !ALLOWED_IMAGE_MIMES.has(file.type)) {
    return { success: false, error: 'Formato no permitido. Usa PNG, JPG, WEBP, SVG o ICO.' }
  }

  const extRaw = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
  const ext = ['png', 'jpg', 'jpeg', 'webp', 'svg', 'ico'].includes(extRaw) ? extRaw : 'png'
  const filePath = `branding/${slot}-${Date.now()}.${ext}`

  const adminSupabase = getLimsAdminClient()
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  // 1) Intentar bucket dedicado `branding_assets` (creándolo automáticamente si no existe)
  let targetBucket = 'branding_assets'
  let uploadRes = await adminSupabase.storage
    .from(targetBucket)
    .upload(filePath, buffer, {
      contentType: file.type || `image/${ext === 'jpg' ? 'jpeg' : ext}`,
      upsert: true,
    })

  if (uploadRes.error) {
    // Intentar crear bucket `branding_assets` automáticamente con Service Role
    await adminSupabase.storage.createBucket('branding_assets', { public: true })
    uploadRes = await adminSupabase.storage
      .from(targetBucket)
      .upload(filePath, buffer, {
        contentType: file.type || `image/${ext === 'jpg' ? 'jpeg' : ext}`,
        upsert: true,
      })
  }

  // 2) Fallback al bucket público existente `archivos_equipos` si `branding_assets` no estuvo disponible
  if (uploadRes.error) {
    targetBucket = 'archivos_equipos'
    uploadRes = await adminSupabase.storage
      .from(targetBucket)
      .upload(filePath, buffer, {
        contentType: file.type || `image/${ext === 'jpg' ? 'jpeg' : ext}`,
        upsert: true,
      })
  }

  if (uploadRes.error) {
    return {
      success: false,
      error: `Error subiendo imagen a almacenamiento: ${uploadRes.error.message}`,
    }
  }

  const { data: publicUrlData } = adminSupabase.storage
    .from(targetBucket)
    .getPublicUrl(filePath)

  return {
    success: true,
    url: publicUrlData.publicUrl,
    bucket: targetBucket,
  }
}
