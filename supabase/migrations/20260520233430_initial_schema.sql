-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create tables
CREATE TABLE public.usuarios (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    nombre_completo TEXT,
    rol TEXT DEFAULT 'operador' CHECK (rol IN ('admin', 'operador', 'analista')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.equipos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    imagen_url TEXT,
    estado_calibracion TEXT DEFAULT 'calibrado' CHECK (estado_calibracion IN ('calibrado', 'vencido', 'mantenimiento')),
    ultima_calibracion DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.estaciones_monitoreo (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    latitud NUMERIC,
    longitud NUMERIC,
    tipo_matriz TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.analistas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre_completo TEXT NOT NULL,
    especialidad TEXT,
    usuario_id UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE public.muestras (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo_interno TEXT UNIQUE NOT NULL,
    estacion_id UUID REFERENCES public.estaciones_monitoreo(id) ON DELETE RESTRICT,
    analista_id UUID REFERENCES public.analistas(id) ON DELETE SET NULL,
    fecha_recoleccion TIMESTAMP WITH TIME ZONE NOT NULL,
    tipo_envase TEXT,
    metricas JSONB DEFAULT '{}'::jsonb,
    estado TEXT DEFAULT 'registrada' CHECK (estado IN ('registrada', 'en_analisis', 'completada')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estaciones_monitoreo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analistas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.muestras ENABLE ROW LEVEL SECURITY;

-- Create basic policies (allow authenticated users full access for demo phase)
CREATE POLICY "Allow authenticated users to manage usuarios" ON public.usuarios FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated users to manage equipos" ON public.equipos FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated users to manage estaciones_monitoreo" ON public.estaciones_monitoreo FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated users to manage analistas" ON public.analistas FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated users to manage muestras" ON public.muestras FOR ALL USING (auth.role() = 'authenticated');
