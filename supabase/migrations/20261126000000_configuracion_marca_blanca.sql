-- =================================================================================
-- MIGRACIÓN: CONFIGURACIÓN DE MARCA BLANCA (WHITE-LABEL) — SOLO ADMINISTRADOR
-- Permite personalizar entidad, logos, fondos de pantalla, colores y tipografía
-- por cada despliegue o cliente sin modificar el código fuente.
-- Fecha: 2026-11-26
-- =================================================================================

CREATE TABLE IF NOT EXISTS public.configuracion_marca_blanca (
    id TEXT PRIMARY KEY DEFAULT 'default',
    app_name TEXT NOT NULL DEFAULT 'Control-Lab EPActg',
    app_short_name TEXT NOT NULL DEFAULT 'Control-Lab v3.0',
    app_tagline TEXT NOT NULL DEFAULT 'Sistema de Gestión de Laboratorio ISO/IEC 17025',
    company_name TEXT NOT NULL DEFAULT 'Establecimiento Público Ambiental EPA Cartagena',
    company_nit TEXT NOT NULL DEFAULT '806.013.999 - 2',
    company_address TEXT NOT NULL DEFAULT 'Brr. Manga 4ta Avenida Calle 28 #27-05 Edificio Seaport - Cartagena de Indias',
    company_phone TEXT NOT NULL DEFAULT '',
    company_email TEXT NOT NULL DEFAULT 'laboratorio@epacartagena.gov.co',
    company_website TEXT NOT NULL DEFAULT 'https://epacartagena.gov.co',
    accreditation_text TEXT NOT NULL DEFAULT 'ISO/IEC 17025:2017',
    report_footer_text TEXT NOT NULL DEFAULT 'Autenticidad validada en Control-Lab EPActg',
    login_welcome_title TEXT NOT NULL DEFAULT '¡Bienvenido a Control-Lab!',
    login_notice TEXT NOT NULL DEFAULT 'Sistema restringido a personal autorizado: Administradores, Coordinadores, Analistas y Supervisores.',
    logo_url TEXT NOT NULL DEFAULT '/logo-epa.png',
    logo_dark_url TEXT NOT NULL DEFAULT '',
    favicon_url TEXT NOT NULL DEFAULT '',
    login_bg_url TEXT NOT NULL DEFAULT '',
    app_bg_url TEXT NOT NULL DEFAULT '',
    bg_style TEXT NOT NULL DEFAULT 'gradient' CHECK (bg_style IN ('gradient', 'solid', 'image')),
    bg_overlay_opacity INTEGER NOT NULL DEFAULT 88 CHECK (bg_overlay_opacity >= 0 AND bg_overlay_opacity <= 98),
    primary_color TEXT NOT NULL DEFAULT '#059669',
    secondary_color TEXT NOT NULL DEFAULT '#0ea5e9',
    background_color TEXT NOT NULL DEFAULT '#f8fafc',
    surface_color TEXT NOT NULL DEFAULT '#ffffff',
    sidebar_bg_color TEXT NOT NULL DEFAULT '',
    color_mode TEXT NOT NULL DEFAULT 'system' CHECK (color_mode IN ('system', 'light', 'dark')),
    border_radius TEXT NOT NULL DEFAULT 'rounded' CHECK (border_radius IN ('sharp', 'rounded', 'pill')),
    font_family TEXT NOT NULL DEFAULT 'inter',
    font_scale TEXT NOT NULL DEFAULT 'normal' CHECK (font_scale IN ('compact', 'normal', 'comfortable')),
    extra_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_by UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.configuracion_marca_blanca ENABLE ROW LEVEL SECURITY;

-- Lectura pública para que /login y /registro muestren el logo y colores antes de iniciar sesión
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'configuracion_marca_blanca'
        AND policyname = 'Lectura publica de configuracion de marca blanca'
    ) THEN
        CREATE POLICY "Lectura publica de configuracion de marca blanca"
        ON public.configuracion_marca_blanca
        FOR SELECT
        USING (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'configuracion_marca_blanca'
        AND policyname = 'Solo admin puede modificar marca blanca'
    ) THEN
        CREATE POLICY "Solo admin puede modificar marca blanca"
        ON public.configuracion_marca_blanca
        FOR ALL
        USING (
            EXISTS (
                SELECT 1 FROM public.usuarios u
                WHERE u.id = auth.uid() AND lower(u.rol) = 'admin'
            )
        )
        WITH CHECK (
            EXISTS (
                SELECT 1 FROM public.usuarios u
                WHERE u.id = auth.uid() AND lower(u.rol) = 'admin'
            )
        );
    END IF;
END $$;

INSERT INTO public.configuracion_marca_blanca (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- Bucket público de almacenamiento para logos, favicons y fondos de pantalla de marca blanca
INSERT INTO storage.buckets (id, name, public)
VALUES ('branding_assets', 'branding_assets', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects'
        AND policyname = 'Public Access branding_assets'
    ) THEN
        CREATE POLICY "Public Access branding_assets"
        ON storage.objects FOR SELECT
        USING (bucket_id = 'branding_assets');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects'
        AND policyname = 'Admin Upload branding_assets'
    ) THEN
        CREATE POLICY "Admin Upload branding_assets"
        ON storage.objects FOR INSERT
        WITH CHECK (
            bucket_id = 'branding_assets'
            AND EXISTS (
                SELECT 1 FROM public.usuarios u
                WHERE u.id = auth.uid() AND lower(u.rol) = 'admin'
            )
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects'
        AND policyname = 'Admin Update branding_assets'
    ) THEN
        CREATE POLICY "Admin Update branding_assets"
        ON storage.objects FOR UPDATE
        USING (
            bucket_id = 'branding_assets'
            AND EXISTS (
                SELECT 1 FROM public.usuarios u
                WHERE u.id = auth.uid() AND lower(u.rol) = 'admin'
            )
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects'
        AND policyname = 'Admin Delete branding_assets'
    ) THEN
        CREATE POLICY "Admin Delete branding_assets"
        ON storage.objects FOR DELETE
        USING (
            bucket_id = 'branding_assets'
            AND EXISTS (
                SELECT 1 FROM public.usuarios u
                WHERE u.id = auth.uid() AND lower(u.rol) = 'admin'
            )
        );
    END IF;
END $$;
