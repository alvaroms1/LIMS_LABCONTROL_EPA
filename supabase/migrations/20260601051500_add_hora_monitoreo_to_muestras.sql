-- Migration: Add column 'hora_monitoreo' to 'muestras' table
ALTER TABLE public.muestras
ADD COLUMN IF NOT EXISTS hora_monitoreo TEXT;
