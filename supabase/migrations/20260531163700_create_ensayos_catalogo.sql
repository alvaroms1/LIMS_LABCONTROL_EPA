-- Create table public.ensayos_catalogo
CREATE TABLE IF NOT EXISTS public.ensayos_catalogo (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT UNIQUE NOT NULL,
    unidad TEXT NOT NULL,
    limite_min NUMERIC,
    limite_max NUMERIC,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.ensayos_catalogo ENABLE ROW LEVEL SECURITY;

-- Enable public RLS policies
CREATE POLICY "Allow authenticated users to manage ensayos_catalogo" ON public.ensayos_catalogo FOR ALL USING (auth.role() = 'authenticated');

-- Seed the initial 8 standard environmental parameters
INSERT INTO public.ensayos_catalogo (nombre, unidad, limite_min, limite_max)
VALUES 
    ('pH', 'pH', 6.5, 9.0),
    ('Turbiedad', 'NTU', NULL, 5.0),
    ('Conductividad', 'µS/cm', NULL, 1000.0),
    ('Oxígeno Disuelto', 'mg/L', 4.0, NULL),
    ('Temperatura', '°C', 15.0, 30.0),
    ('Sólidos Suspendidos Totales (SST)', 'mg/L', NULL, 25.0),
    ('Demanda Bioquímica de Oxígeno (DBO5)', 'mg/L', NULL, 5.0),
    ('Demanda Química de Oxígeno (DQO)', 'mg/L', NULL, 20.0)
ON CONFLICT (nombre) DO NOTHING;
