-- Add 'estado' column
ALTER TABLE public.usuarios 
ADD COLUMN estado TEXT DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'autorizado', 'suspendido'));

-- Update 'rol' constraint
ALTER TABLE public.usuarios DROP CONSTRAINT IF EXISTS usuarios_rol_check;

ALTER TABLE public.usuarios 
ADD CONSTRAINT usuarios_rol_check 
CHECK (rol IN ('admin', 'coordinador', 'analista', 'supervisor'));

-- Change default role for new users
ALTER TABLE public.usuarios ALTER COLUMN rol SET DEFAULT 'supervisor';

-- Create a trigger function to automatically create a user profile when a new user signs up in Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.usuarios (id, email, nombre_completo, rol, estado)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'nombre_completo',
    COALESCE(NEW.raw_user_meta_data->>'rol', 'supervisor'),
    'pendiente' -- Admin needs to authorize them
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger the function every time a user is created
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
