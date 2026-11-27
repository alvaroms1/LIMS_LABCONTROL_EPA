-- Add nombre_muestra column to public.muestras table
ALTER TABLE public.muestras ADD COLUMN IF NOT EXISTS nombre_muestra TEXT;
