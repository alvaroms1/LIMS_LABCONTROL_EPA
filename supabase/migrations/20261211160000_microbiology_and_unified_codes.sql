-- ============================================================================
-- Migración: Módulo de Microbiología (ColonyCount EPA) + Unificación de Códigos LIMS
-- Normativa: ISO/IEC 17025:2017 + Standard Methods APHA SM 9222 J / SM 9222 D
-- ============================================================================

-- 1. Evolución de public.estaciones_monitoreo y normalización EST-LX-MMYY-XXX
ALTER TABLE public.estaciones_monitoreo
  ADD COLUMN IF NOT EXISTS categoria_estacion TEXT DEFAULT 'cartagena_localidad',
  ADD COLUMN IF NOT EXISTS zona TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.estaciones_monitoreo'::regclass
      AND conname = 'estaciones_monitoreo_categoria_check'
  ) THEN
    ALTER TABLE public.estaciones_monitoreo
      ADD CONSTRAINT estaciones_monitoreo_categoria_check
      CHECK (categoria_estacion IN ('cartagena_localidad', 'cliente_externo', 'cliente_interno', 'prueba_evaluacion'));
  END IF;
END $$;

DO $$
DECLARE
  r RECORD;
  v_mmyy TEXT;
  v_seq INT;
  v_prefix TEXT;
  v_new_code TEXT;
BEGIN
  FOR r IN
    SELECT id, codigo_estacion, created_at
    FROM public.estaciones_monitoreo
    WHERE codigo_estacion IS NULL
       OR codigo_estacion !~ '^EST-(L[1-9][0-9]*-(0[1-9]|1[0-2])[0-9]{2}-(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})|(CE|CI)(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})-(0[1-9]|1[0-2])[0-9]{2}-(0[1-9]|[1-9][0-9])|PE-[0-9]{2}-(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2}))$'
    ORDER BY created_at ASC, id ASC
  LOOP
    v_mmyy := to_char(COALESCE(r.created_at, now()) AT TIME ZONE 'America/Bogota', 'MMYY');
    v_prefix := 'EST-L1-' || v_mmyy || '-';

    SELECT COALESCE(MAX((substring(codigo_estacion FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq
    FROM public.estaciones_monitoreo
    WHERE codigo_estacion LIKE v_prefix || '%'
      AND codigo_estacion ~ ('^EST-L1-' || v_mmyy || '-[0-9]{3}$');

    v_new_code := v_prefix || lpad(LEAST(v_seq, 999)::TEXT, 3, '0');

    UPDATE public.estaciones_monitoreo
    SET codigo_estacion = v_new_code,
        categoria_estacion = COALESCE(categoria_estacion, 'cartagena_localidad'),
        zona = COALESCE(zona, 'Localidad 1 — Cartagena de Indias')
    WHERE id = r.id;
  END LOOP;
END $$;

-- 2. Normalización de Monitoreos (MON-MMYY-XXX) e Ítems de Ensayo (IE-*) en public.muestras
DO $$
DECLARE
  rm RECORD;
  ri RECORD;
  v_mmyy TEXT;
  v_seq INT;
  v_mon_prefix TEXT;
  v_new_mon TEXT;
  v_station_code TEXT;
  v_group TEXT;
  v_ie_prefix TEXT;
  v_new_ie TEXT;
BEGIN
  -- 2a. Agrupar monitoreos legacy y asignarlos al formato MON-MMYY-XXX
  FOR rm IN
    SELECT
      id_monitoreo AS old_mon,
      MIN(COALESCE(fecha_recoleccion, created_at, now())) AS min_dt
    FROM public.muestras
    WHERE id_monitoreo IS NOT NULL
      AND id_monitoreo !~ '^MON-(0[1-9]|1[0-2])[0-9]{2}-(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})$'
    GROUP BY id_monitoreo
    ORDER BY MIN(COALESCE(fecha_recoleccion, created_at, now())) ASC, id_monitoreo ASC
  LOOP
    IF rm.old_mon ~ '^MONIT-(0[1-9]|1[0-2])[0-9]{2}-' THEN
      v_mmyy := substring(rm.old_mon FROM '^MONIT-([0-9]{4})-');
    ELSE
      v_mmyy := to_char(rm.min_dt AT TIME ZONE 'America/Bogota', 'MMYY');
    END IF;

    v_mon_prefix := 'MON-' || v_mmyy || '-';

    SELECT COALESCE(MAX((substring(id_monitoreo FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq
    FROM public.muestras
    WHERE id_monitoreo LIKE v_mon_prefix || '%'
      AND id_monitoreo ~ ('^MON-' || v_mmyy || '-[0-9]{3}$');

    v_new_mon := v_mon_prefix || lpad(LEAST(v_seq, 999)::TEXT, 3, '0');

    UPDATE public.muestras
    SET id_monitoreo = v_new_mon
    WHERE id_monitoreo = rm.old_mon;
  END LOOP;

  -- 2b. Migrar códigos internos de muestras legacy (EPA-*) al formato IE-* derivado de su estación
  FOR ri IN
    SELECT m.id, m.estacion_id, m.fecha_recoleccion, m.created_at
    FROM public.muestras m
    WHERE m.codigo_interno IS NULL
       OR m.codigo_interno !~ '^IE-(L[1-9][0-9]*-(0[1-9]|1[0-2])[0-9]{2}-(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})|(CE|CI)(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})-(0[1-9]|1[0-2])[0-9]{2}-(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})|PE-[0-9]{2}-(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})-(0[1-9]|[1-9][0-9]))$'
    ORDER BY COALESCE(m.fecha_recoleccion, m.created_at) ASC, m.created_at ASC, m.id ASC
  LOOP
    SELECT codigo_estacion INTO v_station_code
    FROM public.estaciones_monitoreo
    WHERE id = ri.estacion_id;

    v_group := NULLIF(split_part(COALESCE(v_station_code, ''), '-', 2), '');
    IF v_group IS NULL OR v_group NOT IN ('L1','L2','L3','PE') AND v_group !~ '^(CE|CI)[0-9]{3}$' THEN
      v_group := 'L1';
    END IF;

    IF v_station_code ~ '^EST-PE-[0-9]{2}-[0-9]{3}$' THEN
      v_ie_prefix := regexp_replace(v_station_code, '^EST-', 'IE-') || '-';
      SELECT COALESCE(MAX((substring(codigo_interno FROM '([0-9]{2})$'))::INT), 0) + 1
      INTO v_seq
      FROM public.muestras
      WHERE codigo_interno LIKE v_ie_prefix || '%'
        AND codigo_interno ~ ('^' || v_ie_prefix || '[0-9]{2}$');
      v_new_ie := v_ie_prefix || lpad(LEAST(v_seq, 99)::TEXT, 2, '0');
    ELSE
      v_mmyy := to_char(COALESCE(ri.fecha_recoleccion, ri.created_at, now()) AT TIME ZONE 'America/Bogota', 'MMYY');
      v_ie_prefix := 'IE-' || v_group || '-' || v_mmyy || '-';
      SELECT COALESCE(MAX((substring(codigo_interno FROM '([0-9]{3})$'))::INT), 0) + 1
      INTO v_seq
      FROM public.muestras
      WHERE codigo_interno LIKE v_ie_prefix || '%'
        AND codigo_interno ~ ('^IE-' || v_group || '-' || v_mmyy || '-[0-9]{3}$');
      v_new_ie := v_ie_prefix || lpad(LEAST(v_seq, 999)::TEXT, 3, '0');
    END IF;

    UPDATE public.muestras
    SET codigo_interno = v_new_ie
    WHERE id = ri.id;
  END LOOP;
END $$;

-- 3. Evolución de public.equipos (CCAL-EQ-MMYY-XXX / CCAL-INST-MMYY-XXX continuo sin reinicio anual)
ALTER TABLE public.equipos
  ADD COLUMN IF NOT EXISTS codigo_calibracion TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.equipos'::regclass
      AND conname = 'equipos_codigo_calibracion_key'
  ) THEN
    ALTER TABLE public.equipos
      ADD CONSTRAINT equipos_codigo_calibracion_key UNIQUE (codigo_calibracion);
  END IF;
END $$;

DO $$
DECLARE
  eq RECORD;
  v_cat TEXT;
  v_mmyy TEXT;
  v_seq INT;
  v_ccal TEXT;
BEGIN
  FOR eq IN
    SELECT id, tipo, estado_calibracion, ultima_calibracion, created_at
    FROM public.equipos
    WHERE estado_calibracion = 'calibrado'
      AND (codigo_calibracion IS NULL OR codigo_calibracion !~ '^CCAL-(EQ|INST)-(0[1-9]|1[0-2])[0-9]{2}-(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})$')
    ORDER BY created_at ASC, id ASC
  LOOP
    v_cat := CASE
      WHEN lower(COALESCE(eq.tipo, '')) LIKE '%instrument%' THEN 'INST'
      ELSE 'EQ'
    END;
    v_mmyy := to_char(COALESCE(eq.ultima_calibracion::timestamptz, eq.created_at, now()) AT TIME ZONE 'America/Bogota', 'MMYY');

    SELECT COALESCE(MAX((substring(codigo_calibracion FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq
    FROM public.equipos
    WHERE codigo_calibracion ~ ('^CCAL-' || v_cat || '-(0[1-9]|1[0-2])[0-9]{2}-[0-9]{3}$');

    v_ccal := 'CCAL-' || v_cat || '-' || v_mmyy || '-' || lpad(LEAST(v_seq, 999)::TEXT, 3, '0');

    UPDATE public.equipos
    SET codigo_calibracion = v_ccal
    WHERE id = eq.id;
  END LOOP;

  -- Sembrar equipos/instrumentos esenciales de Microbiología solo si faltan en catálogo calibrado real
  IF NOT EXISTS (
    SELECT 1 FROM public.equipos
    WHERE estado_calibracion = 'calibrado'
      AND lower(nombre) ~ '(term[oó]metro|sonda|pt100)'
  ) THEN
    SELECT COALESCE(MAX((substring(codigo_calibracion FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq
    FROM public.equipos
    WHERE codigo_calibracion ~ '^CCAL-INST-(0[1-9]|1[0-2])[0-9]{2}-[0-9]{3}$';

    INSERT INTO public.equipos (
      codigo_interno, codigo_calibracion, nombre, tipo, marca, modelo,
      caracteristicas, estado_calibracion, ultima_calibracion, frecuencia_meses, proxima_calibracion, fecha_ingreso
    ) VALUES (
      'INST-001',
      'CCAL-INST-1226-' || lpad(v_seq::TEXT, 3, '0'),
      'Termómetro Digital Sonda Pt100 — Recepción / Custodia',
      'Instrumento',
      'Hanna Instruments',
      'HI935005 • S/N TR-014',
      'Instrumento patrón para control de temperatura de recepción e incubación en Microbiología',
      'calibrado',
      DATE '2026-12-01',
      12,
      DATE '2027-12-01',
      CURRENT_DATE
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.equipos
    WHERE estado_calibracion = 'calibrado'
      AND lower(nombre) ~ '(horno|incubadora)'
      AND lower(nombre) ~ '(35|coliblue)'
  ) THEN
    SELECT COALESCE(MAX((substring(codigo_calibracion FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq
    FROM public.equipos
    WHERE codigo_calibracion ~ '^CCAL-EQ-(0[1-9]|1[0-2])[0-9]{2}-[0-9]{3}$';

    INSERT INTO public.equipos (
      codigo_interno, codigo_calibracion, nombre, tipo, marca, modelo,
      caracteristicas, estado_calibracion, ultima_calibracion, frecuencia_meses, proxima_calibracion, fecha_ingreso
    ) VALUES (
      'EQ-MIC-001',
      'CCAL-EQ-1226-' || lpad(v_seq::TEXT, 3, '0'),
      'Horno / Incubadora #1 (35.0 ± 0.5 °C — m-ColiBlue24)',
      'Equipo',
      'Memmert',
      'IN55 • S/N INC-01',
      'Incubadora microbiológica controlada a 35.0 ± 0.5 °C para APHA SM 9222 J',
      'calibrado',
      DATE '2026-12-01',
      12,
      DATE '2027-12-01',
      CURRENT_DATE
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.equipos
    WHERE estado_calibracion = 'calibrado'
      AND lower(nombre) ~ '(ba[nñ]o|incubadora)'
      AND lower(nombre) ~ '(44\.5|m-fc|termotoler)'
  ) THEN
    SELECT COALESCE(MAX((substring(codigo_calibracion FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq
    FROM public.equipos
    WHERE codigo_calibracion ~ '^CCAL-EQ-(0[1-9]|1[0-2])[0-9]{2}-[0-9]{3}$';

    INSERT INTO public.equipos (
      codigo_interno, codigo_calibracion, nombre, tipo, marca, modelo,
      caracteristicas, estado_calibracion, ultima_calibracion, frecuencia_meses, proxima_calibracion, fecha_ingreso
    ) VALUES (
      'EQ-MIC-002',
      'CCAL-EQ-1226-' || lpad(v_seq::TEXT, 3, '0'),
      'Baño / Incubadora #2 (44.5 ± 0.2 °C — Termotolerantes m-FC)',
      'Equipo',
      'Julabo / Binder',
      'TW20 / BD56 • S/N INC-02',
      'Baño termostático de precisión 44.5 ± 0.2 °C para coliformes fecales APHA SM 9222 D',
      'calibrado',
      DATE '2026-12-01',
      12,
      DATE '2027-12-01',
      CURRENT_DATE
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.equipos
    WHERE estado_calibracion = 'calibrado'
      AND lower(nombre) ~ '(bomba.*vac[ií]o|manifold)'
  ) THEN
    SELECT COALESCE(MAX((substring(codigo_calibracion FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq
    FROM public.equipos
    WHERE codigo_calibracion ~ '^CCAL-EQ-(0[1-9]|1[0-2])[0-9]{2}-[0-9]{3}$';

    INSERT INTO public.equipos (
      codigo_interno, codigo_calibracion, nombre, tipo, marca, modelo,
      caracteristicas, estado_calibracion, ultima_calibracion, frecuencia_meses, proxima_calibracion, fecha_ingreso
    ) VALUES (
      'EQ-MIC-003',
      'CCAL-EQ-1226-' || lpad(v_seq::TEXT, 3, '0'),
      'Bomba de Vacío Manifold Microbiología #1',
      'Equipo',
      'Millipore',
      'WP6111560 • S/N BV-01',
      'Bomba de vacío para filtración por membrana 47 mm / 0.45 µm',
      'calibrado',
      DATE '2026-12-01',
      12,
      DATE '2027-12-01',
      CURRENT_DATE
    );
  END IF;
END $$;

-- 4. Evolución de public.inventario (LOTE-(REA|SOL|CNS|EPP|VID|INS|EST)-MMYY-XXX con reinicio anual)
ALTER TABLE public.inventario
  ADD COLUMN IF NOT EXISTS en_uso BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS categoria_micro TEXT,
  ADD COLUMN IF NOT EXISTS parametros_calidad JSONB NOT NULL DEFAULT '{}'::jsonb;

DO $$
DECLARE
  v_con_name TEXT;
BEGIN
  SELECT conname INTO v_con_name
  FROM pg_constraint
  WHERE conrelid = 'public.inventario'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%tipo%';

  IF v_con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.inventario DROP CONSTRAINT %I', v_con_name);
  END IF;

  ALTER TABLE public.inventario
    ADD CONSTRAINT inventario_tipo_check
    CHECK (tipo IN ('reactivo', 'solucion_stock', 'solucion_estandar', 'consumible', 'epp', 'vidreria', 'instrumento', 'esterilizacion', 'otro'));
END $$;

DO $$
DECLARE
  inv RECORD;
  v_sigla TEXT;
  v_mmyy TEXT;
  v_yy TEXT;
  v_seq INT;
  v_new_code TEXT;
  v_notes TEXT;
BEGIN
  FOR inv IN
    SELECT id, codigo_interno, tipo, lote, notas, created_at
    FROM public.inventario
    WHERE codigo_interno IS NULL
       OR codigo_interno !~ '^LOTE-(REA|SOL|CNS|EPP|VID|INS|EST)-(0[1-9]|1[0-2])[0-9]{2}-(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})$'
    ORDER BY created_at ASC, id ASC
  LOOP
    v_sigla := CASE inv.tipo
      WHEN 'reactivo' THEN 'REA'
      WHEN 'solucion_stock' THEN 'SOL'
      WHEN 'solucion_estandar' THEN 'SOL'
      WHEN 'consumible' THEN 'CNS'
      WHEN 'epp' THEN 'EPP'
      WHEN 'vidreria' THEN 'VID'
      WHEN 'instrumento' THEN 'INS'
      WHEN 'esterilizacion' THEN 'EST'
      ELSE 'CNS'
    END;

    IF inv.codigo_interno ~ '^INV-[A-Z]+-(0[1-9]|1[0-2])[0-9]{2}-' THEN
      v_mmyy := substring(inv.codigo_interno FROM '^INV-[A-Z]+-([0-9]{4})-');
    ELSE
      v_mmyy := to_char(COALESCE(inv.created_at, now()) AT TIME ZONE 'America/Bogota', 'MMYY');
    END IF;
    v_yy := right(v_mmyy, 2);

    SELECT COALESCE(MAX((substring(codigo_interno FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq
    FROM public.inventario
    WHERE codigo_interno ~ ('^LOTE-' || v_sigla || '-(0[1-9]|1[0-2])' || v_yy || '-[0-9]{3}$');

    v_new_code := 'LOTE-' || v_sigla || '-' || v_mmyy || '-' || lpad(LEAST(v_seq, 999)::TEXT, 3, '0');
    v_notes := inv.notas;
    IF inv.lote IS NOT NULL AND inv.lote <> '' AND inv.lote <> v_new_code THEN
      v_notes := trim(both E'\n' FROM COALESCE(inv.notas || E'\n', '') || 'Lote fabricante previo: ' || inv.lote);
    END IF;

    UPDATE public.inventario
    SET codigo_interno = v_new_code,
        lote = v_new_code,
        notas = v_notes
    WHERE id = inv.id;
  END LOOP;

  -- Sembrar lotes reales de Microbiología solo si aún no existen
  IF NOT EXISTS (SELECT 1 FROM public.inventario WHERE categoria_micro = 'media_coliblue') THEN
    SELECT COALESCE(MAX((substring(codigo_interno FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq FROM public.inventario WHERE codigo_interno ~ '^LOTE-REA-(0[1-9]|1[0-2])26-[0-9]{3}$';
    v_new_code := 'LOTE-REA-1226-' || lpad(v_seq::TEXT, 3, '0');
    INSERT INTO public.inventario (
      codigo_interno, nombre, tipo, cantidad_stock, unidad_medida, lote, fecha_vencimiento,
      proveedor, ubicacion, stock_minimo, estado, en_uso, categoria_micro, notas
    ) VALUES (
      v_new_code, 'Caldo m-ColiBlue24® (Ampolla 2 mL, Hach)', 'reactivo', 25, 'amp.',
      v_new_code, DATE '2027-06-30', 'Hach', 'Refrigerador Microbiología 2–8 °C', 5, 'vigente', true, 'media_coliblue',
      'Medio cromogénico/fluorogénico APHA SM 9222 J / US EPA 10029'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.inventario WHERE categoria_micro = 'media_mfc') THEN
    SELECT COALESCE(MAX((substring(codigo_interno FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq FROM public.inventario WHERE codigo_interno ~ '^LOTE-REA-(0[1-9]|1[0-2])26-[0-9]{3}$';
    v_new_code := 'LOTE-REA-1226-' || lpad(v_seq::TEXT, 3, '0');
    INSERT INTO public.inventario (
      codigo_interno, nombre, tipo, cantidad_stock, unidad_medida, lote, fecha_vencimiento,
      proveedor, ubicacion, stock_minimo, estado, en_uso, categoria_micro, notas
    ) VALUES (
      v_new_code, 'Caldo m-FC c/ Ácido Rosólico (Ampolla 2 mL)', 'reactivo', 25, 'amp.',
      v_new_code, DATE '2027-05-20', 'Millipore / Hach', 'Refrigerador Microbiología 2–8 °C', 5, 'vigente', true, 'media_mfc',
      'Coliformes termotolerantes (fecales) 44.5 °C APHA SM 9222 D'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.inventario WHERE categoria_micro = 'sterilization') THEN
    SELECT COALESCE(MAX((substring(codigo_interno FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq FROM public.inventario WHERE codigo_interno ~ '^LOTE-EST-(0[1-9]|1[0-2])26-[0-9]{3}$';
    v_new_code := 'LOTE-EST-1226-' || lpad(v_seq::TEXT, 3, '0');
    INSERT INTO public.inventario (
      codigo_interno, nombre, tipo, cantidad_stock, unidad_medida, lote,
      ubicacion, stock_minimo, estado, en_uso, categoria_micro, notas
    ) VALUES (
      v_new_code, 'Autoclave 121 °C / 15 min — Embudos, Pinzas y Tubos', 'esterilizacion', 0, 'proceso',
      v_new_code, 'Área de Esterilización / Autoclave', 0, 'vigente', true, 'sterilization',
      'Proceso de esterilización de implementos LOTE-EST (no genera descuento Kardex)'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.inventario WHERE categoria_micro = 'membrane_filter') THEN
    SELECT COALESCE(MAX((substring(codigo_interno FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq FROM public.inventario WHERE codigo_interno ~ '^LOTE-CNS-(0[1-9]|1[0-2])26-[0-9]{3}$';
    v_new_code := 'LOTE-CNS-1226-' || lpad(v_seq::TEXT, 3, '0');
    INSERT INTO public.inventario (
      codigo_interno, nombre, tipo, cantidad_stock, unidad_medida, lote, fecha_vencimiento,
      proveedor, ubicacion, stock_minimo, estado, en_uso, categoria_micro, notas
    ) VALUES (
      v_new_code, 'Membrana Filtrante MCE 0.45 µm 47 mm Cuadriculada', 'consumible', 50, 'und.',
      v_new_code, DATE '2028-03-31', 'Millipore / Sartorius', 'Mesón Filtración Microbiología', 10, 'vigente', true, 'membrane_filter',
      'Lote activo en uso actual para filtración por membrana 47 mm'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.inventario WHERE categoria_micro = 'absorbent_pad') THEN
    SELECT COALESCE(MAX((substring(codigo_interno FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq FROM public.inventario WHERE codigo_interno ~ '^LOTE-CNS-(0[1-9]|1[0-2])26-[0-9]{3}$';
    v_new_code := 'LOTE-CNS-1226-' || lpad(v_seq::TEXT, 3, '0');
    INSERT INTO public.inventario (
      codigo_interno, nombre, tipo, cantidad_stock, unidad_medida, lote, fecha_vencimiento,
      proveedor, ubicacion, stock_minimo, estado, en_uso, categoria_micro, notas
    ) VALUES (
      v_new_code, 'Almohadillas (Pads) Absorbentes Estériles 47 mm', 'consumible', 50, 'und.',
      v_new_code, DATE '2028-03-31', 'Millipore / Hach', 'Mesón Filtración Microbiología', 10, 'vigente', true, 'absorbent_pad',
      'Almohadillas estériles para medio líquido 2 mL'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.inventario WHERE categoria_micro = 'whirlpak') THEN
    SELECT COALESCE(MAX((substring(codigo_interno FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq FROM public.inventario WHERE codigo_interno ~ '^LOTE-CNS-(0[1-9]|1[0-2])26-[0-9]{3}$';
    v_new_code := 'LOTE-CNS-1226-' || lpad(v_seq::TEXT, 3, '0');
    INSERT INTO public.inventario (
      codigo_interno, nombre, tipo, cantidad_stock, unidad_medida, lote, fecha_vencimiento,
      proveedor, ubicacion, stock_minimo, estado, en_uso, categoria_micro, notas
    ) VALUES (
      v_new_code, 'Bolsas Estériles Whirl-Pak® 18 oz c/ Tiosulfato', 'consumible', 50, 'bolsas',
      v_new_code, DATE '2028-06-30', 'Nasco Whirl-Pak', 'Almacén Muestreo Microbiológico', 10, 'vigente', true, 'whirlpak',
      'Bolsas estériles para muestreo microbiológico de agua'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.inventario WHERE categoria_micro = 'peptone_water') THEN
    SELECT COALESCE(MAX((substring(codigo_interno FROM '([0-9]{3})$'))::INT), 0) + 1
    INTO v_seq FROM public.inventario WHERE codigo_interno ~ '^LOTE-SOL-(0[1-9]|1[0-2])26-[0-9]{3}$';
    v_new_code := 'LOTE-SOL-1226-' || lpad(v_seq::TEXT, 3, '0');
    INSERT INTO public.inventario (
      codigo_interno, nombre, tipo, cantidad_stock, unidad_medida, lote, fecha_vencimiento,
      proveedor, ubicacion, stock_minimo, estado, en_uso, categoria_micro, parametros_calidad, notas
    ) VALUES (
      v_new_code, 'Agua Peptonada Tamponada 0.1% Estéril (Dilución)', 'solucion_stock', 60, 'tubos',
      v_new_code, DATE '2027-06-30', 'Preparación Interna EPA', 'Refrigerador Soluciones 4 °C', 10, 'vigente', true, 'peptone_water',
      '{"defaultPh":7.0,"defaultConductivityUsCm":38.5,"defaultDissolvedOxygenPct":92.4,"defaultStorageTempC":4.0,"defaultPreAnalysisTempC":20.5}'::jsonb,
      'Agua de dilución peptonada estéril con verificación fisicoquímica previa'
    );
  END IF;
END $$;

-- 5. Tablas de Microbiología (ColonyCount EPA) bajo ISO/IEC 17025:2017

CREATE TABLE IF NOT EXISTS public.microbiology_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_code TEXT NOT NULL UNIQUE CHECK (
    analysis_code ~ '^A-MIC-(0[1-9]|[12][0-9]|3[01])(0[1-9]|1[0-2])[0-9]{2}-(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})$'
  ),
  method_id TEXT NOT NULL CHECK (method_id IN ('m-coliblue24', 'm-fc')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'approved')),
  analysis_created BOOLEAN NOT NULL DEFAULT true,
  estacion_id UUID REFERENCES public.estaciones_monitoreo(id) ON DELETE SET NULL,
  muestra_id UUID REFERENCES public.muestras(id) ON DELETE SET NULL,
  sample_code TEXT NOT NULL DEFAULT '',
  monitoring_id TEXT NOT NULL DEFAULT '',
  station_unique_code TEXT NOT NULL DEFAULT '',
  station_name TEXT NOT NULL DEFAULT '',
  active_filter_index INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  calculation JSONB NOT NULL DEFAULT '{}'::jsonb,
  roi JSONB NOT NULL DEFAULT '{}'::jsonb,
  exclusion_zones JSONB NOT NULL DEFAULT '[]'::jsonb,
  enhancements JSONB NOT NULL DEFAULT '{}'::jsonb,
  detection_params JSONB NOT NULL DEFAULT '{}'::jsonb,
  markers JSONB NOT NULL DEFAULT '[]'::jsonb,
  auto_snapshot JSONB,
  image_width INTEGER NOT NULL DEFAULT 0,
  image_height INTEGER NOT NULL DEFAULT 0,
  original_image_path TEXT,
  enhanced_image_path TEXT,
  thumbnail_path TEXT,
  primary_result_ufc NUMERIC,
  secondary_result_ufc NUMERIC,
  validity_status TEXT,
  integrity_hash TEXT NOT NULL DEFAULT 'pendiente',
  inventory_consumed BOOLEAN NOT NULL DEFAULT false,
  created_by UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.microbiology_filter_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id UUID NOT NULL REFERENCES public.microbiology_analyses(id) ON DELETE CASCADE,
  slot_index INTEGER NOT NULL CHECK (slot_index >= 0 AND slot_index < 5),
  dilution_index INTEGER NOT NULL CHECK (dilution_index >= 1 AND dilution_index <= 5),
  factor NUMERIC NOT NULL DEFAULT 1,
  volume_ml NUMERIC NOT NULL DEFAULT 100,
  original_image_path TEXT,
  enhanced_image_path TEXT,
  thumbnail_path TEXT,
  image_width INTEGER NOT NULL DEFAULT 0,
  image_height INTEGER NOT NULL DEFAULT 0,
  roi JSONB NOT NULL DEFAULT '{}'::jsonb,
  exclusion_zones JSONB NOT NULL DEFAULT '[]'::jsonb,
  enhancements JSONB NOT NULL DEFAULT '{}'::jsonb,
  detection_params JSONB NOT NULL DEFAULT '{}'::jsonb,
  markers JSONB NOT NULL DEFAULT '[]'::jsonb,
  auto_snapshot JSONB,
  calculation JSONB NOT NULL DEFAULT '{}'::jsonb,
  edit_saved BOOLEAN NOT NULL DEFAULT false,
  human_confirmed BOOLEAN NOT NULL DEFAULT false,
  human_confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (analysis_id, slot_index)
);

CREATE TABLE IF NOT EXISTS public.microbiology_audit_trail (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_event_id TEXT UNIQUE,
  analysis_id UUID NOT NULL REFERENCES public.microbiology_analyses(id) ON DELETE RESTRICT,
  analysis_code TEXT NOT NULL,
  timestamp_iso TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_id UUID DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL CHECK (
    action IN (
      'CREATED',
      'IMAGE_ENHANCED',
      'AUTO_DETECTED',
      'MARKER_ADDED',
      'MARKER_REMOVED',
      'MARKER_RECLASSIFIED',
      'ROI_UPDATED',
      'EXCLUSION_ADDED',
      'EXCLUSION_REMOVED',
      'METADATA_UPDATED',
      'REPORT_VIEWED',
      'SUBMITTED_REVIEW',
      'APPROVED_LOCKED',
      'REOPENED'
    )
  ),
  details TEXT NOT NULL,
  previous_value TEXT,
  new_value TEXT,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índices sobre FKs y columnas de filtro frecuente
CREATE INDEX IF NOT EXISTS idx_microbiology_analyses_created_by
  ON public.microbiology_analyses (created_by);
CREATE INDEX IF NOT EXISTS idx_microbiology_analyses_estacion_id
  ON public.microbiology_analyses (estacion_id);
CREATE INDEX IF NOT EXISTS idx_microbiology_analyses_muestra_id
  ON public.microbiology_analyses (muestra_id);
CREATE INDEX IF NOT EXISTS idx_microbiology_analyses_approved_by
  ON public.microbiology_analyses (approved_by);
CREATE INDEX IF NOT EXISTS idx_microbiology_analyses_active_updated
  ON public.microbiology_analyses (updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_microbiology_filter_slots_analysis_id
  ON public.microbiology_filter_slots (analysis_id);

CREATE INDEX IF NOT EXISTS idx_microbiology_audit_trail_analysis_ts
  ON public.microbiology_audit_trail (analysis_id, timestamp_iso ASC);
CREATE INDEX IF NOT EXISTS idx_microbiology_audit_trail_actor_id
  ON public.microbiology_audit_trail (actor_id);

-- Triggers con search_path fijo
CREATE OR REPLACE FUNCTION public.set_microbiology_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_microbiology_analyses_updated_at ON public.microbiology_analyses;
CREATE TRIGGER trg_microbiology_analyses_updated_at
  BEFORE UPDATE ON public.microbiology_analyses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_microbiology_updated_at();

DROP TRIGGER IF EXISTS trg_microbiology_filter_slots_updated_at ON public.microbiology_filter_slots;
CREATE TRIGGER trg_microbiology_filter_slots_updated_at
  BEFORE UPDATE ON public.microbiology_filter_slots
  FOR EACH ROW
  EXECUTE FUNCTION public.set_microbiology_updated_at();

CREATE OR REPLACE FUNCTION public.prevent_microbiology_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'ISO/IEC 17025: public.microbiology_audit_trail es estrictamente inmutable y no permite UPDATE ni DELETE.';
END;
$$;

DROP TRIGGER IF EXISTS trg_microbiology_audit_immutable ON public.microbiology_audit_trail;
CREATE TRIGGER trg_microbiology_audit_immutable
  BEFORE UPDATE OR DELETE ON public.microbiology_audit_trail
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_microbiology_audit_mutation();

-- 6. Row Level Security (RLS) ISO/IEC 17025
ALTER TABLE public.microbiology_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.microbiology_filter_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.microbiology_audit_trail ENABLE ROW LEVEL SECURITY;

-- microbiology_analyses policies
DROP POLICY IF EXISTS microbiology_analyses_select ON public.microbiology_analyses;
CREATE POLICY microbiology_analyses_select
  ON public.microbiology_analyses
  FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL);

DROP POLICY IF EXISTS microbiology_analyses_insert ON public.microbiology_analyses;
CREATE POLICY microbiology_analyses_insert
  ON public.microbiology_analyses
  FOR INSERT
  TO authenticated
  WITH CHECK (created_by = (select auth.uid()) AND status IN ('draft', 'review'));

DROP POLICY IF EXISTS microbiology_analyses_update ON public.microbiology_analyses;
CREATE POLICY microbiology_analyses_update
  ON public.microbiology_analyses
  FOR UPDATE
  TO authenticated
  USING (
    deleted_at IS NULL
    AND (
      status <> 'approved'
      OR EXISTS (
        SELECT 1 FROM public.usuarios u
        WHERE u.id = (select auth.uid())
          AND lower(u.rol) IN ('admin', 'director', 'coordinador')
      )
    )
  )
  WITH CHECK (
    (select auth.uid()) IS NOT NULL
    AND (
      status IN ('draft', 'review')
      OR EXISTS (
        SELECT 1 FROM public.usuarios u
        WHERE u.id = (select auth.uid())
          AND lower(u.rol) IN ('admin', 'director', 'coordinador')
      )
    )
  );

-- microbiology_filter_slots policies
DROP POLICY IF EXISTS microbiology_filter_slots_select ON public.microbiology_filter_slots;
CREATE POLICY microbiology_filter_slots_select
  ON public.microbiology_filter_slots
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.microbiology_analyses a
      WHERE a.id = analysis_id AND a.deleted_at IS NULL
    )
  );

DROP POLICY IF EXISTS microbiology_filter_slots_insert ON public.microbiology_filter_slots;
CREATE POLICY microbiology_filter_slots_insert
  ON public.microbiology_filter_slots
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.microbiology_analyses a
      WHERE a.id = analysis_id AND a.deleted_at IS NULL AND a.status <> 'approved'
    )
  );

DROP POLICY IF EXISTS microbiology_filter_slots_update ON public.microbiology_filter_slots;
CREATE POLICY microbiology_filter_slots_update
  ON public.microbiology_filter_slots
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.microbiology_analyses a
      WHERE a.id = analysis_id AND a.deleted_at IS NULL AND a.status <> 'approved'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.microbiology_analyses a
      WHERE a.id = analysis_id AND a.deleted_at IS NULL AND a.status <> 'approved'
    )
  );

DROP POLICY IF EXISTS microbiology_filter_slots_delete ON public.microbiology_filter_slots;
CREATE POLICY microbiology_filter_slots_delete
  ON public.microbiology_filter_slots
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.microbiology_analyses a
      WHERE a.id = analysis_id AND a.status = 'draft'
    )
  );

-- microbiology_audit_trail policies (ESTRICTAMENTE INMUTABLE: SOLO SELECT + INSERT)
DROP POLICY IF EXISTS microbiology_audit_trail_select ON public.microbiology_audit_trail;
CREATE POLICY microbiology_audit_trail_select
  ON public.microbiology_audit_trail
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS microbiology_audit_trail_insert ON public.microbiology_audit_trail;
CREATE POLICY microbiology_audit_trail_insert
  ON public.microbiology_audit_trail
  FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = (select auth.uid()) OR actor_id IS NULL);

REVOKE UPDATE, DELETE, TRUNCATE ON public.microbiology_audit_trail FROM anon, authenticated;

-- 7. Bucket privado Supabase Storage: microbiology-plates
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'microbiology-plates',
  'microbiology-plates',
  false,
  15728640,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 15728640,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS microbiology_plates_select ON storage.objects;
CREATE POLICY microbiology_plates_select
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'microbiology-plates');

DROP POLICY IF EXISTS microbiology_plates_insert ON storage.objects;
CREATE POLICY microbiology_plates_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'microbiology-plates');

DROP POLICY IF EXISTS microbiology_plates_update ON storage.objects;
CREATE POLICY microbiology_plates_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'microbiology-plates')
  WITH CHECK (bucket_id = 'microbiology-plates');

DROP POLICY IF EXISTS microbiology_plates_delete ON storage.objects;
CREATE POLICY microbiology_plates_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'microbiology-plates'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );
