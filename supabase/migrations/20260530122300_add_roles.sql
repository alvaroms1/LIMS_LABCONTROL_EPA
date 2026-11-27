-- Drop old role constraint
ALTER TABLE public.usuarios DROP CONSTRAINT IF EXISTS usuarios_rol_check;

-- Add updated role check constraint allowing 'invitado' and 'director'
ALTER TABLE public.usuarios 
ADD CONSTRAINT usuarios_rol_check 
CHECK (rol IN ('admin', 'coordinador', 'analista', 'supervisor', 'invitado', 'director'));
