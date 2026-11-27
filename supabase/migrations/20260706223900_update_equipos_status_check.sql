-- Modificar restricción check de estado_calibracion en la tabla equipos
ALTER TABLE public.equipos DROP CONSTRAINT IF EXISTS equipos_estado_calibracion_check;

ALTER TABLE public.equipos ADD CONSTRAINT equipos_estado_calibracion_check 
CHECK (estado_calibracion IN ('calibrado', 'vencido', 'mantenimiento', 'no_calibrado', 'no_requiere'));
