CREATE TABLE IF NOT EXISTS inventario_retesteos (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  inventario_id UUID NOT NULL REFERENCES inventario(id) ON DELETE CASCADE,
  solicitado_por_id UUID NOT NULL REFERENCES usuarios(id),
  descripcion_proceso TEXT NOT NULL,
  fecha_ensayo DATE NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobado', 'rechazado')),
  aprobado_por_id UUID REFERENCES usuarios(id),
  fecha_creacion TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  fecha_aprobacion TIMESTAMP WITH TIME ZONE
);
