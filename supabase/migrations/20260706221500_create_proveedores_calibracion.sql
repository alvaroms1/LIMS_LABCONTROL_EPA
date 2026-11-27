-- Crear tabla de proveedores de calibración
CREATE TABLE IF NOT EXISTS public.proveedores_calibracion (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    nit_o_registro TEXT,
    contacto TEXT,
    telefono TEXT,
    email TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Habilitar RLS en proveedores_calibracion
ALTER TABLE public.proveedores_calibracion ENABLE ROW LEVEL SECURITY;

-- Crear políticas para proveedores_calibracion
CREATE POLICY "Allow authenticated users to manage proveedores_calibracion" 
ON public.proveedores_calibracion 
FOR ALL 
USING (auth.role() = 'authenticated');

-- Modificar tabla de equipos para enlazar con proveedores y certificados
ALTER TABLE public.equipos 
ADD COLUMN IF NOT EXISTS proveedor_calibracion_id UUID REFERENCES public.proveedores_calibracion(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS certificado_calibracion TEXT,
ADD COLUMN IF NOT EXISTS certificado_calidad TEXT;
