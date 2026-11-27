-- Añadir columnas para almacenar el ejecutor del re-testeo
ALTER TABLE inventario_retesteos 
ADD COLUMN ejecutor_nombre text,
ADD COLUMN ejecutor_rol text;
