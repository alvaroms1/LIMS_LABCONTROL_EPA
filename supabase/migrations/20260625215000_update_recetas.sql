-- Migración para añadir fecha_actualizacion a recetas

ALTER TABLE public.inventario_recetas
ADD COLUMN IF NOT EXISTS fecha_actualizacion TIMESTAMP WITH TIME ZONE;
