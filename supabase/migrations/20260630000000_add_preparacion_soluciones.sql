-- Añadir columnas para historial de preparaciones en el inventario
ALTER TABLE public.inventario
ADD COLUMN analista_preparador text,
ADD COLUMN ensayo_destinado text;
