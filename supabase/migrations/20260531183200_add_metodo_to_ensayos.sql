-- Alter table public.ensayos_catalogo to add metodo
ALTER TABLE public.ensayos_catalogo ADD COLUMN IF NOT EXISTS metodo TEXT;

-- Update existing catalog records with standard international methods for laboratory analysis
UPDATE public.ensayos_catalogo SET metodo = 'SM 4500-H+ B' WHERE nombre = 'pH';
UPDATE public.ensayos_catalogo SET metodo = 'EPA 180.1 / SM 2130 B' WHERE nombre = 'Turbiedad';
UPDATE public.ensayos_catalogo SET metodo = 'SM 2510 B' WHERE nombre = 'Conductividad';
UPDATE public.ensayos_catalogo SET metodo = 'SM 4500-O G' WHERE nombre = 'Oxígeno Disuelto';
UPDATE public.ensayos_catalogo SET metodo = 'SM 2550 B' WHERE nombre = 'Temperatura';
UPDATE public.ensayos_catalogo SET metodo = 'SM 2540 D' WHERE nombre = 'Sólidos Suspendidos Totales (SST)';
UPDATE public.ensayos_catalogo SET metodo = 'SM 5210 B' WHERE nombre = 'Demanda Bioquímica de Oxígeno (DBO5)';
UPDATE public.ensayos_catalogo SET metodo = 'SM 5220 D' WHERE nombre = 'Demanda Química de Oxígeno (DQO)';

-- Update any other/custom records that might be null
UPDATE public.ensayos_catalogo SET metodo = 'SM Standard' WHERE metodo IS NULL;
