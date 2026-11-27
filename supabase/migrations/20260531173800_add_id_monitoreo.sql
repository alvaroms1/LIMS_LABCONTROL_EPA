-- Alter table public.muestras to add id_monitoreo
ALTER TABLE public.muestras ADD COLUMN IF NOT EXISTS id_monitoreo TEXT;

-- Update existing records to have a consistent default id_monitoreo based on created_at with a 4-digit consecutive (0001)
UPDATE public.muestras 
SET id_monitoreo = 'MON-' || to_char(created_at, 'MMYY') || '-0001' 
WHERE id_monitoreo IS NULL;

-- Make it NOT NULL for future constraints if desired, but we keep it optional or default for safety
-- Create index for high-performance grouping and searches
CREATE INDEX IF NOT EXISTS idx_muestras_id_monitoreo ON public.muestras(id_monitoreo);
