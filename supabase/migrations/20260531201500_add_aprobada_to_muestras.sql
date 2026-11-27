-- Migration: Add column 'aprobada' to 'muestras' table
ALTER TABLE public.muestras
ADD COLUMN aprobada BOOLEAN NOT NULL DEFAULT FALSE;
