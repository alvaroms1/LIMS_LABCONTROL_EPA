-- Crear tabla de auditoría de eliminaciones
CREATE TABLE IF NOT EXISTS public.auditoria_eliminaciones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tabla_afectada TEXT NOT NULL,
    registro_id TEXT NOT NULL,
    datos_eliminados JSONB NOT NULL,
    eliminado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    fecha_eliminacion TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    motivo TEXT NOT NULL
);

-- Políticas de seguridad (RLS)
ALTER TABLE public.auditoria_eliminaciones ENABLE ROW LEVEL SECURITY;

-- Solo los ADMIN pueden ver los logs de auditoría
CREATE POLICY "Admin puede ver auditoría" ON public.auditoria_eliminaciones
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.usuarios
            WHERE usuarios.id = auth.uid()
            AND usuarios.rol = 'admin'
        )
    );

-- El sistema (Service Role) puede insertar (ya que lo haremos mediante server actions)
-- Sin embargo, si insertamos desde el backend autenticado, necesitaremos permitir INSERT
-- a los roles que pueden eliminar (admin y director)
CREATE POLICY "Admin y Director pueden insertar auditoría" ON public.auditoria_eliminaciones
    FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.usuarios
            WHERE usuarios.id = auth.uid()
            AND (usuarios.rol = 'admin' OR usuarios.rol = 'director')
        )
    );
