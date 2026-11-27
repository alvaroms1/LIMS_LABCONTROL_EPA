-- =================================================================================
-- MIGRACIÓN INTEGRAL SISLAB-17025 ENTERPRISE (ISO/IEC 17025:2017 - ONAC / IDEAM)
-- Laboratorio de Calidad Ambiental - Establecimiento Público Ambiental EPA Cartagena
-- Fecha: 2026-10-19
-- =================================================================================

-- 1. SISTEMA DE GESTIÓN DE CALIDAD (SGC - Cláusula 8.2 / 8.3 / 8.4)
CREATE TABLE IF NOT EXISTS public.sislab_sgc_bovedas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    nombre TEXT NOT NULL,
    tipo_acceso TEXT NOT NULL,
    ubicacion TEXT NOT NULL,
    documentos_alojados INTEGER DEFAULT 0,
    responsable TEXT NOT NULL,
    retencion_anios INTEGER DEFAULT 5,
    estado TEXT DEFAULT 'Activa',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_sgc_documentos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    titulo TEXT NOT NULL,
    tipo TEXT NOT NULL,
    proceso TEXT NOT NULL,
    version TEXT NOT NULL DEFAULT '01',
    fecha_vigencia DATE NOT NULL,
    estado TEXT DEFAULT 'Vigente',
    responsable TEXT NOT NULL,
    boveda TEXT,
    clausula_iso TEXT,
    resumen TEXT,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_sgc_anexos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    documento_asociado TEXT NOT NULL,
    nombre TEXT NOT NULL,
    formato TEXT NOT NULL,
    tamano TEXT,
    fecha_carga DATE DEFAULT CURRENT_DATE,
    responsable TEXT NOT NULL,
    ubicacion_fisica TEXT,
    estado TEXT DEFAULT 'Activo',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 2. MEJORA CONTINUA, ACCIONES CORRECTIVAS Y QUEJAS/RECLAMOS (Cláusula 7.9 / 8.6 / 8.7)
CREATE TABLE IF NOT EXISTS public.sislab_mejora_planes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    origen TEXT NOT NULL,
    tipo_hallazgo TEXT NOT NULL,
    clausula_iso TEXT,
    descripcion TEXT NOT NULL,
    causa_raiz TEXT,
    accion_propuesta TEXT NOT NULL,
    responsable TEXT NOT NULL,
    fecha_compromiso DATE,
    avance INTEGER DEFAULT 0,
    estado TEXT DEFAULT 'En Ejecución',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_mejora_qyr (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    fecha_recepcion DATE DEFAULT CURRENT_DATE,
    cliente TEXT NOT NULL,
    contacto TEXT,
    tipo TEXT NOT NULL,
    muestra_asociada TEXT,
    motivo TEXT NOT NULL,
    analisis_imparcialidad TEXT,
    respuesta_emitida TEXT,
    dias_respuesta INTEGER DEFAULT 1,
    estado TEXT DEFAULT 'Abierto',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 3. EQUIPOS, SERVICIOS METROLÓGICOS Y TEMPERATURAS (Cláusula 6.3 / 6.4 / 6.5)
CREATE TABLE IF NOT EXISTS public.sislab_equipos_servicios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    equipo_codigo TEXT NOT NULL,
    equipo_nombre TEXT NOT NULL,
    tipo_servicio TEXT NOT NULL,
    proveedor TEXT NOT NULL,
    fecha_ejecucion DATE NOT NULL,
    proximo_servicio DATE,
    certificado_nro TEXT,
    incertidumbre_declarada TEXT,
    costo_cop NUMERIC(14,2) DEFAULT 0,
    estado TEXT DEFAULT 'Conforme / Aprobado',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_equipos_temperaturas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    equipo_codigo TEXT NOT NULL,
    equipo_nombre TEXT NOT NULL,
    fecha DATE DEFAULT CURRENT_DATE,
    turno TEXT NOT NULL,
    temperatura_registrada NUMERIC(6,2) NOT NULL,
    rango_min NUMERIC(6,2) NOT NULL,
    rango_max NUMERIC(6,2) NOT NULL,
    humedad_relativa NUMERIC(5,2),
    termometro_patron TEXT,
    responsable TEXT NOT NULL,
    cumple TEXT DEFAULT 'Conforme',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 4. GESTIÓN DE FLOTA VEHICULAR Y EMBARCACIONES DE MUESTREO (Cláusula 6.3 / 7.3)
CREATE TABLE IF NOT EXISTS public.sislab_vehiculos_flota (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    placa TEXT UNIQUE NOT NULL,
    tipo TEXT NOT NULL,
    marca_modelo TEXT NOT NULL,
    capacidad TEXT,
    conductor_asignado TEXT,
    kilometraje_actual INTEGER DEFAULT 0,
    gps_id TEXT,
    estado TEXT DEFAULT 'Operativo',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_vehiculos_documentos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    vehiculo_placa TEXT NOT NULL,
    tipo_documento TEXT NOT NULL,
    entidad_emisora TEXT NOT NULL,
    numero_poliza TEXT NOT NULL,
    fecha_expedicion DATE NOT NULL,
    fecha_vencimiento DATE NOT NULL,
    estado TEXT DEFAULT 'Vigente',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_vehiculos_mantenimientos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    vehiculo_placa TEXT NOT NULL,
    tipo_mantenimiento TEXT NOT NULL,
    taller_proveedor TEXT NOT NULL,
    fecha_ingreso DATE NOT NULL,
    kilometraje INTEGER DEFAULT 0,
    costo_cop NUMERIC(14,2) DEFAULT 0,
    proximo_kilometraje INTEGER,
    estado TEXT DEFAULT 'Completado',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 5. GESTIÓN COMERCIAL, CLIENTES Y COTIZACIONES (Cláusula 7.1)
CREATE TABLE IF NOT EXISTS public.sislab_clientes_sucursales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    cliente TEXT NOT NULL,
    nit TEXT NOT NULL,
    sucursal TEXT NOT NULL,
    direccion TEXT NOT NULL,
    municipio TEXT DEFAULT 'Cartagena D.T. y C.',
    coordenadas TEXT,
    telefono TEXT,
    estado TEXT DEFAULT 'Activa',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_clientes_contactos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    cliente TEXT NOT NULL,
    nombre TEXT NOT NULL,
    cargo TEXT,
    email TEXT NOT NULL,
    telefono TEXT,
    autorizado_informes TEXT DEFAULT 'Sí',
    estado TEXT DEFAULT 'Activo',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_clientes_listas_precios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    nombre TEXT NOT NULL,
    tipo_cliente TEXT NOT NULL,
    moneda TEXT DEFAULT 'COP',
    descuento_maximo_pct NUMERIC(5,2) DEFAULT 0,
    vigencia_desde DATE NOT NULL,
    vigencia_hasta DATE NOT NULL,
    ensayos_incluidos INTEGER DEFAULT 0,
    valor_base_promedio NUMERIC(14,2) DEFAULT 0,
    estado TEXT DEFAULT 'Vigente',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_clientes_paquetes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    nombre TEXT NOT NULL,
    matriz TEXT NOT NULL,
    parametros TEXT NOT NULL,
    norma_referencia TEXT,
    tiempo_entrega_dias INTEGER DEFAULT 7,
    valor_paquete_cop NUMERIC(14,2) DEFAULT 0,
    estado TEXT DEFAULT 'Activo',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_cotizaciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    fecha DATE DEFAULT CURRENT_DATE,
    cliente TEXT NOT NULL,
    nit TEXT,
    contacto TEXT,
    proyecto TEXT NOT NULL,
    paquete TEXT,
    cantidad_muestras INTEGER DEFAULT 1,
    subtotal_cop NUMERIC(14,2) DEFAULT 0,
    iva_cop NUMERIC(14,2) DEFAULT 0,
    total_cop NUMERIC(14,2) DEFAULT 0,
    validez_dias INTEGER DEFAULT 30,
    estado TEXT DEFAULT 'En Revisión Cliente',
    responsable_comercial TEXT,
    revision_capacidad_iso71 TEXT,
    cotizacion_origen TEXT,
    historial_trazabilidad TEXT,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 6. COMPETENCIA TÉCNICA DEL PERSONAL (Cláusula 6.2)
CREATE TABLE IF NOT EXISTS public.sislab_personal_expedientes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    nombre_completo TEXT NOT NULL,
    cargo TEXT NOT NULL,
    profesion TEXT NOT NULL,
    tarjeta_profesional TEXT,
    experiencia_anios INTEGER DEFAULT 1,
    metodos_autorizados TEXT NOT NULL,
    fecha_ultima_evaluacion DATE,
    calificacion_competencia TEXT,
    compromiso_imparcialidad TEXT,
    estado TEXT DEFAULT 'Autorizado Vigente',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_personal_capacitaciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    tema TEXT NOT NULL,
    entidad_formadora TEXT NOT NULL,
    intensidad_horas INTEGER DEFAULT 8,
    fecha_realizacion DATE NOT NULL,
    asistentes TEXT,
    evaluacion_eficacia TEXT,
    estado TEXT DEFAULT 'Ejecutada y Evaluada',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_personal_externo (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    nombre_completo TEXT NOT NULL,
    empresa TEXT NOT NULL,
    rol_externo TEXT NOT NULL,
    acreditacion_verificada TEXT,
    acuerdo_confidencialidad TEXT,
    supervisor_interno TEXT,
    estado TEXT DEFAULT 'Habilitado',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 7. OPERACIONES DE CAMPO, SUBCONTRATACIÓN Y LABORATORIO (Cláusula 6.6 / 7.3 / 7.4 / 7.8)
CREATE TABLE IF NOT EXISTS public.sislab_operaciones_planes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    nombre_campana TEXT NOT NULL,
    cuerpo_agua TEXT NOT NULL,
    estaciones_programadas TEXT NOT NULL,
    fecha_programada DATE NOT NULL,
    vehiculo_asignado TEXT,
    lider_campo TEXT,
    norma_objetivo TEXT,
    estado TEXT DEFAULT 'Programado',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_operaciones_reportes_campo (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    plan_asociado TEXT,
    estacion TEXT NOT NULL,
    fecha_hora_toma TEXT NOT NULL,
    condicion_climatica TEXT,
    ph_insitu NUMERIC(5,2),
    temperatura_agua_c NUMERIC(5,2),
    oxigeno_disuelto_mgl NUMERIC(5,2),
    conductividad_uscm NUMERIC(10,2),
    observaciones_campo TEXT,
    responsable_toma TEXT,
    estado TEXT DEFAULT 'Entregado a Recepción',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_recepcion_subcontratacion (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    muestra_codigo TEXT NOT NULL,
    parametro_subcontratado TEXT NOT NULL,
    laboratorio_aliado TEXT NOT NULL,
    acreditacion_aliado TEXT NOT NULL,
    motivo_subcontratacion TEXT,
    fecha_envio DATE DEFAULT CURRENT_DATE,
    temperatura_recepcion_aliado TEXT,
    estado TEXT DEFAULT 'En Análisis',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_inventario_controlados (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    sustancia TEXT NOT NULL,
    cas TEXT,
    tipo_control TEXT NOT NULL,
    uso_analitico TEXT,
    lote TEXT,
    stock_disponible_ml NUMERIC(10,2) DEFAULT 0,
    consumo_mes_ml NUMERIC(10,2) DEFAULT 0,
    ubicacion_segura TEXT,
    responsable_custodia TEXT,
    estado TEXT DEFAULT 'Controlado al Día (SICOQ)',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_lab_desecho_muestras (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    lote_muestras TEXT NOT NULL,
    matriz TEXT NOT NULL,
    fecha_ingreso_original DATE,
    fecha_disposicion DATE DEFAULT CURRENT_DATE,
    tratamiento_previo TEXT,
    gestor_ambiental TEXT,
    acta_respel_nro TEXT,
    autorizado_por TEXT,
    estado TEXT DEFAULT 'Dispuesto con Certificado RESPEL',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_lab_informes_tecnicos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    muestra_codigo TEXT NOT NULL,
    cliente TEXT NOT NULL,
    estacion TEXT,
    fecha_emision DATE DEFAULT CURRENT_DATE,
    norma_evaluada TEXT,
    concepto_conformidad TEXT,
    regla_decision_iso TEXT,
    firmado_por TEXT,
    sello_acreditacion TEXT,
    estado TEXT DEFAULT 'Emitido y Entregado',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 8. DIRECCIÓN TÉCNICA, ADMINISTRACIÓN Y SISTEMA (Cláusula 6.6 / 7.2 / 7.8 / 7.11)
CREATE TABLE IF NOT EXISTS public.sislab_dir_normas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    nombre TEXT NOT NULL,
    alcance_matriz TEXT NOT NULL,
    parametros_regulados TEXT NOT NULL,
    regla_decision TEXT,
    vigencia TEXT DEFAULT 'Vigente Nacional',
    estado TEXT DEFAULT 'Activa',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_dir_ensayos_analistas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    analista TEXT NOT NULL,
    ensayo TEXT NOT NULL,
    metodo TEXT NOT NULL,
    limite_cuantificacion TEXT,
    incertidumbre_expandida TEXT,
    r_r_precision TEXT,
    fecha_autorizacion DATE,
    estado TEXT DEFAULT 'Autorizado ONAC/IDEAM',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_dir_parametros_equipos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    parametro TEXT NOT NULL,
    metodo TEXT NOT NULL,
    equipo_principal TEXT NOT NULL,
    equipo_auxiliar TEXT,
    patron_verificacion TEXT,
    estado_trazabilidad TEXT DEFAULT 'Trazable al SI (Vigente)',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_dir_tipos_informes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    nombre TEXT NOT NULL,
    codigo_formato_sgc TEXT,
    incluye_declaracion_conformidad TEXT,
    incluye_incertidumbre TEXT,
    firma_requerida TEXT,
    estado TEXT DEFAULT 'Vigente',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_admin_ordenes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    fecha_emision DATE DEFAULT CURRENT_DATE,
    proveedor TEXT NOT NULL,
    nit_proveedor TEXT,
    concepto TEXT NOT NULL,
    evaluacion_iso66 TEXT,
    valor_total_cop NUMERIC(14,2) DEFAULT 0,
    rubro_presupuestal TEXT,
    estado TEXT DEFAULT 'Emitida',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_admin_facturas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    cotizacion_asociada TEXT,
    cliente TEXT NOT NULL,
    nit TEXT,
    fecha_emision DATE DEFAULT CURRENT_DATE,
    fecha_vencimiento DATE,
    subtotal_cop NUMERIC(14,2) DEFAULT 0,
    iva_cop NUMERIC(14,2) DEFAULT 0,
    total_cop NUMERIC(14,2) DEFAULT 0,
    cufe_dian TEXT,
    estado_pago TEXT DEFAULT 'Pendiente de Pago',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_admin_actas_entrega (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    informe_asociado TEXT NOT NULL,
    cliente TEXT NOT NULL,
    receptor_nombre TEXT,
    medio_entrega TEXT,
    fecha_hora_entrega TEXT,
    acuse_recibo TEXT,
    encuesta_satisfaccion TEXT,
    estado TEXT DEFAULT 'Entregado y Cerrado',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_admin_proveedores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    razon_social TEXT NOT NULL,
    nit TEXT NOT NULL,
    categoria_suministro TEXT NOT NULL,
    acreditacion_iso TEXT,
    puntaje_evaluacion NUMERIC(5,2) DEFAULT 95.0,
    fecha_evaluacion DATE,
    clasificacion_desempeno TEXT,
    estado TEXT DEFAULT 'Aprobado en Lista Oficial',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_sys_soporte_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    fecha_reporte DATE DEFAULT CURRENT_DATE,
    usuario_solicitante TEXT NOT NULL,
    modulo_afectado TEXT NOT NULL,
    prioridad TEXT DEFAULT 'Media',
    descripcion TEXT NOT NULL,
    solucion_aplicada TEXT,
    responsable_ti TEXT,
    estado TEXT DEFAULT 'Abierto',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_sys_permisos_menu (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    rol TEXT NOT NULL,
    modulos_habilitados TEXT NOT NULL,
    nivel_escritura TEXT,
    restriccion_imparcialidad TEXT,
    estado TEXT DEFAULT 'Activo',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_sys_extensiones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    dependencia_area TEXT NOT NULL,
    responsable TEXT,
    extension_telefonica TEXT NOT NULL,
    correo_institucional TEXT,
    ubicacion_sede TEXT,
    horario_atencion TEXT,
    estado TEXT DEFAULT 'Activa',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_sys_tablas_basicas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    catalogo TEXT NOT NULL,
    valor TEXT NOT NULL,
    codigo_ideam TEXT,
    descripcion TEXT,
    estado TEXT DEFAULT 'Activo',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_sys_dias_festivos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    fecha DATE NOT NULL,
    celebracion TEXT NOT NULL,
    ambito TEXT DEFAULT 'Nacional (Colombia)',
    afecta_tat_habiles TEXT DEFAULT 'Sí',
    guardia_microbiologia TEXT,
    estado TEXT DEFAULT 'Activo',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.sislab_sys_mensajes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo TEXT UNIQUE NOT NULL,
    fecha TEXT NOT NULL,
    remitente TEXT NOT NULL,
    destinatario TEXT NOT NULL,
    asunto TEXT NOT NULL,
    prioridad TEXT DEFAULT 'Normal',
    mensaje TEXT NOT NULL,
    leido TEXT,
    estado TEXT DEFAULT 'Publicado',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 9. ÍNDICE OPTIMIZADO SOBRE public.auditoria_resultados PARA ENTIDADES SISLAB
CREATE INDEX IF NOT EXISTS idx_auditoria_resultados_sislab_entity
ON public.auditoria_resultados(accion, id_monitoreo);

-- 10. POLÍTICAS RLS PARA LECTURA Y GESTIÓN DE ENTIDADES OPERATIVAS SISLAB EN auditoria_resultados
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'auditoria_resultados'
        AND policyname = 'Usuarios autenticados pueden consultar entidades SISLAB'
    ) THEN
        CREATE POLICY "Usuarios autenticados pueden consultar entidades SISLAB"
        ON public.auditoria_resultados
        FOR SELECT
        USING (accion LIKE 'SISLAB_ENTITY:%' OR accion = 'INGRESO_SESION');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'auditoria_resultados'
        AND policyname = 'Usuarios autenticados pueden actualizar entidades SISLAB y sesiones propias'
    ) THEN
        CREATE POLICY "Usuarios autenticados pueden actualizar entidades SISLAB y sesiones propias"
        ON public.auditoria_resultados
        FOR UPDATE
        USING (accion LIKE 'SISLAB_ENTITY:%' OR accion = 'INGRESO_SESION');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'auditoria_resultados'
        AND policyname = 'Usuarios autenticados pueden eliminar entidades SISLAB'
    ) THEN
        CREATE POLICY "Usuarios autenticados pueden eliminar entidades SISLAB"
        ON public.auditoria_resultados
        FOR DELETE
        USING (accion LIKE 'SISLAB_ENTITY:%');
    END IF;
END $$;
