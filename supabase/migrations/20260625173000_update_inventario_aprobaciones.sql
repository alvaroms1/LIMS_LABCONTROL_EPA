-- Migración para añadir trazabilidad y flujos de aprobación al inventario

-- 1. Añadir el usuario que registra el artículo
ALTER TABLE public.inventario
ADD COLUMN IF NOT EXISTS registrado_por_id UUID REFERENCES public.usuarios(id) ON DELETE SET NULL;

-- 2. Añadir el estado al Kardex para manejar aprobaciones de salidas
ALTER TABLE public.inventario_kardex
ADD COLUMN IF NOT EXISTS estado TEXT DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'rechazada'));

-- Actualizar registros existentes para que sean 'aprobada' (asumiendo que ya pasaron)
UPDATE public.inventario_kardex SET estado = 'aprobada' WHERE estado = 'pendiente';
