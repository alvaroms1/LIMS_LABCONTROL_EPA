-- Modificar la tabla equipos para el módulo de Calibración
ALTER TABLE public.equipos 
ADD COLUMN IF NOT EXISTS codigo_interno TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS modelo TEXT,
ADD COLUMN IF NOT EXISTS caracteristicas TEXT,
ADD COLUMN IF NOT EXISTS fotos TEXT[] DEFAULT '{}'::TEXT[],
ADD COLUMN IF NOT EXISTS frecuencia_meses INTEGER DEFAULT 12,
ADD COLUMN IF NOT EXISTS proxima_calibracion DATE;
