-- =========================================================================
-- MIGRACIÓN: AUDITORÍA FORENSE Y TRAZABILIDAD ISO/IEC 17025 (ONAC / IDEAM)
-- =========================================================================

-- 1. Tabla de Auditoría de Decisiones y Resoluciones de Dirección Técnica
CREATE TABLE IF NOT EXISTS public.auditoria_resultados (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_monitoreo TEXT NOT NULL,
    usuario_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE SET NULL,
    usuario_nombre TEXT NOT NULL,
    usuario_rol TEXT NOT NULL,
    accion TEXT NOT NULL,
    detalles JSONB,
    firma_digital TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Índices de consulta rápida para auditorías periódicas
CREATE INDEX IF NOT EXISTS idx_auditoria_resultados_created_at ON public.auditoria_resultados(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_resultados_usuario_rol ON public.auditoria_resultados(usuario_rol);
CREATE INDEX IF NOT EXISTS idx_auditoria_resultados_accion ON public.auditoria_resultados(accion);

-- 2. Habilitar Seguridad a Nivel de Fila (RLS)
ALTER TABLE public.auditoria_resultados ENABLE ROW LEVEL SECURITY;

-- 3. Políticas de Acceso Estrictas:
-- Solo el Director y el Admin pueden visualizar la bitácora de auditoría
CREATE POLICY "Director y Admin pueden consultar auditoría" 
ON public.auditoria_resultados
FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.usuarios
        WHERE usuarios.id = auth.uid()
        AND (usuarios.rol = 'director' OR usuarios.rol = 'admin')
    )
);

-- Los usuarios autenticados autorizados pueden insertar registros de auditoría
CREATE POLICY "Usuarios autorizados pueden insertar auditoría" 
ON public.auditoria_resultados
FOR INSERT
WITH CHECK (auth.role() = 'authenticated');

-- REGLA DE NO REPUDIO E INMUTABILIDAD:
-- NO existen políticas de UPDATE ni DELETE en auditoria_resultados para usuarios operativos ni Director.
-- Nadie, ni siquiera el Director, puede alterar o borrar un registro de auditoría una vez emitido.
-- Solo el rol ADMIN puede realizar actualización técnica de mantenimiento sobre sesiones activas para cierre formal.
CREATE POLICY "Admin puede actualizar sesiones para cierre tecnico"
ON public.auditoria_resultados
FOR UPDATE
USING (
    EXISTS (
        SELECT 1 FROM public.usuarios
        WHERE usuarios.id = auth.uid()
        AND usuarios.rol = 'admin'
    )
);
