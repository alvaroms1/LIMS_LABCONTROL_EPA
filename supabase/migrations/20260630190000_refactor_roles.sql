-- 1. Modify the foreign key in muestras that points to analistas
ALTER TABLE public.muestras DROP CONSTRAINT IF EXISTS muestras_analista_id_fkey;

-- Clear old data that points to the analistas table so the new constraint doesn't fail
UPDATE public.muestras SET analista_id = NULL;

-- Now analista_id points to usuarios(id)
ALTER TABLE public.muestras ADD CONSTRAINT muestras_analista_id_fkey FOREIGN KEY (analista_id) REFERENCES public.usuarios(id) ON DELETE SET NULL;

-- 2. Drop the old analistas table
DROP TABLE IF EXISTS public.analistas;

-- 3. Create the new roles table
CREATE TABLE public.roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rol TEXT UNIQUE NOT NULL
);

-- Enable RLS for roles
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow authenticated users to read roles" ON public.roles FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated users to manage roles" ON public.roles FOR ALL USING (auth.role() = 'authenticated');

-- 4. Insert the default roles
INSERT INTO public.roles (rol) VALUES
    ('admin'),
    ('director'),
    ('coordinador'),
    ('analista'),
    ('operador'),
    ('cliente')
ON CONFLICT (rol) DO NOTHING;

-- 5. Add rol_id to usuarios and relate it to roles
ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS rol_id UUID REFERENCES public.roles(id) ON DELETE SET NULL;

-- 6. Populate the rol_id based on the current rol text column
UPDATE public.usuarios u
SET rol_id = r.id
FROM public.roles r
WHERE u.rol = r.rol;
