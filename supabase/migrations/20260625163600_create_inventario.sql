-- =============================================
-- MÓDULO DE INVENTARIO: Tablas principales
-- =============================================

-- Tabla principal de inventario
CREATE TABLE public.inventario (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo_interno TEXT UNIQUE,
    nombre TEXT NOT NULL,
    tipo TEXT NOT NULL DEFAULT 'reactivo' CHECK (tipo IN ('reactivo', 'solucion_stock', 'solucion_estandar', 'consumible', 'epp', 'vidreria', 'otro')),
    cantidad_stock NUMERIC DEFAULT 0,
    unidad_medida TEXT DEFAULT 'g',
    lote TEXT,
    fecha_vencimiento DATE,
    fecha_retesteo DATE,
    proveedor TEXT,
    ubicacion TEXT,
    stock_minimo NUMERIC DEFAULT 0,
    concentracion TEXT,
    numero_cas TEXT,
    estado TEXT DEFAULT 'vigente' CHECK (estado IN ('vigente', 'por_vencer', 'vencido', 'agotado')),
    notas TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Kardex de movimientos (entradas y salidas)
CREATE TABLE public.inventario_kardex (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inventario_id UUID NOT NULL REFERENCES public.inventario(id) ON DELETE CASCADE,
    tipo_movimiento TEXT NOT NULL CHECK (tipo_movimiento IN ('entrada', 'salida')),
    cantidad NUMERIC NOT NULL,
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    hora TIME NOT NULL DEFAULT CURRENT_TIME,
    proposito TEXT,
    solicitante_id UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
    aprobado_por_id UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
    notas TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Recetas para preparación de soluciones
CREATE TABLE public.inventario_recetas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    inventario_id UUID REFERENCES public.inventario(id) ON DELETE SET NULL,
    estado TEXT DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'rechazada')),
    aprobado_por_id UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
    fecha_aprobacion DATE,
    creado_por_id UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
    notas TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Componentes de cada receta
CREATE TABLE public.inventario_receta_componentes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receta_id UUID NOT NULL REFERENCES public.inventario_recetas(id) ON DELETE CASCADE,
    inventario_id UUID REFERENCES public.inventario(id) ON DELETE SET NULL,
    nombre_componente TEXT NOT NULL,
    cantidad NUMERIC NOT NULL,
    unidad TEXT NOT NULL DEFAULT 'g',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Habilitar RLS
ALTER TABLE public.inventario ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventario_kardex ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventario_recetas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventario_receta_componentes ENABLE ROW LEVEL SECURITY;

-- Políticas de acceso
CREATE POLICY "Allow authenticated users to manage inventario" ON public.inventario FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated users to manage inventario_kardex" ON public.inventario_kardex FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated users to manage inventario_recetas" ON public.inventario_recetas FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Allow authenticated users to manage inventario_receta_componentes" ON public.inventario_receta_componentes FOR ALL USING (auth.role() = 'authenticated');
