-- Update public.estaciones_monitoreo table schema
ALTER TABLE public.estaciones_monitoreo ADD COLUMN IF NOT EXISTS codigo_estacion TEXT UNIQUE;
ALTER TABLE public.estaciones_monitoreo ADD COLUMN IF NOT EXISTS fotos TEXT[] DEFAULT '{}';
