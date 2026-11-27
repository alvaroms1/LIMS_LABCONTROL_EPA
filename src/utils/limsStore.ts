import { createClient as createSupabaseClient } from '@supabase/supabase-js'

export interface LimsCollectionItem {
  id: string
  codigo?: string
  created_at?: string
  updated_at?: string
  [key: string]: any
}

export const LIMS_COLLECTIONS = [
  'sgc_documentos',
  'sgc_anexos',
  'sgc_bovedas',
  'mejora_planes',
  'mejora_qyr',
  'equipos_servicios',
  'equipos_temperaturas',
  'vehiculos_flota',
  'vehiculos_documentos',
  'vehiculos_mantenimientos',
  'clientes_sucursales',
  'clientes_contactos',
  'clientes_listas_precios',
  'clientes_paquetes',
  'tarifario_ensayos',
  'cotizaciones',
  'personal_expedientes',
  'personal_capacitaciones',
  'personal_externo',
  'operaciones_planes',
  'operaciones_reportes_campo',
  'recepcion_subcontratacion',
  'inventario_controlados',
  'lab_desecho_muestras',
  'lab_informes_tecnicos',
  'dir_normas',
  'dir_ensayos_analistas',
  'dir_parametros_equipos',
  'dir_tipos_informes',
  'admin_ordenes',
  'admin_facturas',
  'admin_actas_entrega',
  'admin_proveedores',
  'sys_soporte_tickets',
  'sys_permisos_menu',
  'sys_extensiones',
  'sys_tablas_basicas',
  'sys_dias_festivos',
  'sys_mensajes'
] as const

export type LimsCollectionName = (typeof LIMS_COLLECTIONS)[number] | string

/**
 * Crea cliente administrativo de Supabase con Service Role Key (o Anon Key de respaldo)
 * para operaciones de persistencia empresarial LIMS-17025 sobre public.auditoria_resultados
 */
export function getLimsAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  return createSupabaseClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  })
}

export const LIMS_SEED_DATA: Record<string, any[]> = {
  sgc_documentos: [
    {
      codigo: 'M-SGC-001',
      titulo: 'Manual de Calidad ISO/IEC 17025:2017 - Laboratorio Ambiental EPA Cartagena',
      tipo: 'Manual',
      proceso: 'Dirección Estratégica y Calidad',
      version: '08',
      fecha_vigencia: '2026-01-15',
      estado: 'Vigente',
      responsable: 'Coordinador de Calidad SGC',
      boveda: 'BOV-CAL-01',
      clausula_iso: '8.2 Documentación del sistema de gestión',
      resumen: 'Define la política, objetivos, estructura organizacional y alcance de acreditación ONAC / IDEAM del Laboratorio de Calidad Ambiental del EPA Cartagena.'
    },
    {
      codigo: 'P-LAB-004',
      titulo: 'Procedimiento de Aseguramiento de la Validez de los Resultados Fisicoquímicos',
      tipo: 'Procedimiento',
      proceso: 'Gestión Técnica Laboratorio',
      version: '05',
      fecha_vigencia: '2026-02-10',
      estado: 'Vigente',
      responsable: 'Director Técnico',
      boveda: 'BOV-TEC-02',
      clausula_iso: '7.7 Aseguramiento de la validez de los resultados',
      resumen: 'Establece cartas de control, blancos, duplicados, estándares de verificación (LCS) y participación en ensayos de aptitud EA.'
    },
    {
      codigo: 'I-MU-002',
      titulo: 'Instructivo de Muestreo Hidrobiológico y Fisicoquímico en Cuerpos de Agua Estuarinos',
      tipo: 'Instructivo',
      proceso: 'Operaciones y Muestreo de Campo',
      version: '04',
      fecha_vigencia: '2026-03-01',
      estado: 'Vigente',
      responsable: 'Coordinador de Muestreo',
      boveda: 'BOV-OPE-03',
      clausula_iso: '7.3 Muestreo',
      resumen: 'Protocolo estandarizado IDEAM para toma, preservación y transporte de muestras en Ciénaga de la Virgen, Bahía de Cartagena y Caño Juan Angola.'
    },
    {
      codigo: 'F-REC-001',
      titulo: 'Formato de Cadena de Custodia y Recepción de Muestras Ambientales',
      tipo: 'Formato',
      proceso: 'Recepción y Custodia',
      version: '06',
      fecha_vigencia: '2026-01-20',
      estado: 'Vigente',
      responsable: 'Responsable de Recepción',
      boveda: 'BOV-TEC-02',
      clausula_iso: '7.4 Manipulación de los ítems de ensayo',
      resumen: 'Registro oficial de ingreso, verificación de temperatura (≤ 6 °C), integridad de sellos y asignación de código ciego interno.'
    }
  ],

  sgc_anexos: [
    {
      codigo: 'ANX-2026-001',
      documento_asociado: 'P-LAB-004',
      nombre: 'Certificado de Acreditación ONAC / Resolución IDEAM Vigente 2026',
      formato: 'PDF Firmado Digitalmente',
      tamano: '2.4 MB',
      fecha_carga: '2026-01-18',
      responsable: 'Director Técnico',
      ubicacion_fisica: 'Archivo Central SGC - Carpeta Acreditación',
      estado: 'Activo'
    },
    {
      codigo: 'ANX-2026-002',
      documento_asociado: 'I-MU-002',
      nombre: 'Tabla Oficial de Preservantes, Envases y Tiempos Máximos de Retención (Standard Methods 24th Ed)',
      formato: 'XLSX / PDF',
      tamano: '1.1 MB',
      fecha_carga: '2026-02-05',
      responsable: 'Coordinador de Muestreo',
      ubicacion_fisica: 'Bóveda Técnica Digital',
      estado: 'Activo'
    }
  ],

  sgc_bovedas: [
    {
      codigo: 'BOV-CAL-01',
      nombre: 'Bóveda Maestra del Sistema de Gestión de Calidad (ISO/IEC 17025)',
      tipo_acceso: 'Restringido (Dirección y Calidad)',
      ubicacion: 'Servidor Seguro EPA / Respaldo Cloud Cifrado AES-256',
      documentos_alojados: 48,
      responsable: 'Coordinador de Calidad SGC',
      retencion_anios: 10,
      estado: 'Activa'
    },
    {
      codigo: 'BOV-TEC-02',
      nombre: 'Bóveda de Métodos Analíticos, Validaciones y Cadenas de Custodia',
      tipo_acceso: 'Personal Técnico Autorizado',
      ubicacion: 'Repositorio Documental LIMS - Nodo Laboratorio Manga',
      documentos_alojados: 112,
      responsable: 'Director Técnico',
      retencion_anios: 7,
      estado: 'Activa'
    },
    {
      codigo: 'BOV-OPE-03',
      nombre: 'Bóveda de Planes de Monitoreo, Bitácoras de Campo y Actas EPA',
      tipo_acceso: 'Operadores de Campo y Supervisores',
      ubicacion: 'Repositorio Operativo EPA Cartagena',
      documentos_alojados: 85,
      responsable: 'Coordinador de Muestreo',
      retencion_anios: 5,
      estado: 'Activa'
    }
  ],

  mejora_planes: [
    {
      codigo: 'PM-2026-001',
      origen: 'Auditoría Interna ISO/IEC 17025',
      tipo_hallazgo: 'Oportunidad de Mejora',
      clausula_iso: '7.7.1 Control de calidad analítico',
      descripcion: 'Automatizar alertas tempranas de tendencia en cartas de control Shewhart para DBO5 y DQO antes de superar ±2 desviaciones estándar.',
      causa_raiz: 'El análisis de tendencia de 7 puntos consecutivos se realizaba semanalmente de forma manual.',
      accion_propuesta: 'Integrar validación automática de reglas de Nelson/Westgard en el módulo de ensayos del LIMS.',
      responsable: 'Líder de Fisicoquímica',
      fecha_compromiso: '2026-11-30',
      avance: 85,
      estado: 'En Ejecución'
    },
    {
      codigo: 'PM-2026-002',
      origen: 'Evaluación Externa IDEAM',
      tipo_hallazgo: 'No Conformidad Menor',
      clausula_iso: '6.4.10 Comprobaciones intermedias de equipos',
      descripcion: 'Fortalecer la frecuencia de verificación intermedia de micropipetas automáticas utilizadas en siembra microbiológica.',
      causa_raiz: 'Cronograma de verificaciones gravimétricas no contemplaba incremento de muestras en temporada de lluvias.',
      accion_propuesta: 'Establecer verificación gravimétrica quincenal obligatoria y bloqueo preventivo en sistema.',
      responsable: 'Analista de Microbiología',
      fecha_compromiso: '2026-10-30',
      avance: 100,
      estado: 'Cerrado Eficaz'
    }
  ],

  mejora_qyr: [
    {
      codigo: 'QYR-2026-001',
      fecha_recepcion: '2026-09-12',
      cliente: 'Aguas de Cartagena S.A. E.S.P. (ACUACAR)',
      contacto: 'Ing. Carlos Mendoza - Jefe Control Calidad',
      tipo: 'Reclamo Técnico',
      muestra_asociada: 'MUE-2026-089',
      motivo: 'Solicitud de aclaración sobre incertidumbre expandida reportada en parámetro Aceites y Grasas en punto Ceballos.',
      analisis_imparcialidad: 'Revisión realizada por Director Técnico (no participó en el ensayo original, cumpliendo ISO 17025 Cláusula 7.9.6).',
      respuesta_emitida: 'Se entregó memoria de cálculo de incertidumbre y certificado del lote de hexano grado HPLC. Cliente conforme.',
      estado: 'Cerrado Satisfactorio',
      dias_respuesta: 3
    },
    {
      codigo: 'QYR-2026-002',
      fecha_recepcion: '2026-10-05',
      cliente: 'Sociedad Portuaria Regional de Cartagena (SPRC)',
      contacto: 'Dra. Laura Vélez - Gestión Ambiental',
      tipo: 'Sugerencia / Felicitación',
      muestra_asociada: 'MUE-2026-114',
      motivo: 'Reconocimiento por entrega oportuna de resultados de monitoreo de aguas de lastre y sedimentos marinos.',
      analisis_imparcialidad: 'Registrado en indicadores de satisfacción del cliente.',
      respuesta_emitida: 'Agradecimiento oficial remitido por Dirección General EPA Cartagena.',
      estado: 'Cerrado Satisfactorio',
      dias_respuesta: 1
    }
  ],

  equipos_servicios: [
    {
      codigo: 'SRV-EQ-2026-01',
      equipo_codigo: 'EQ-LAB-001',
      equipo_nombre: 'Espectrofotómetro UV-Vis HACH DR6000',
      tipo_servicio: 'Calibración Acreditada ONAC',
      proveedor: 'Metrología Analítica de Colombia S.A.S. (Acreditado ONAC 19-LAC-014)',
      fecha_ejecucion: '2026-08-15',
      proximo_servicio: '2027-08-15',
      certificado_nro: 'CERT-ONAC-88412',
      incertidumbre_declarada: '± 0.003 Abs (k=2)',
      costo_cop: 1850000,
      estado: 'Conforme / Aprobado'
    },
    {
      codigo: 'SRV-EQ-2026-02',
      equipo_codigo: 'EQ-CAM-003',
      equipo_nombre: 'Multiparámetro Portátil HQ40d (pH, OD, Conductividad)',
      tipo_servicio: 'Mantenimiento Preventivo y Ajuste de Sensores',
      proveedor: 'Instrumentación Científica del Caribe Ltda.',
      fecha_ejecucion: '2026-09-20',
      proximo_servicio: '2026-12-20',
      certificado_nro: 'MNT-2026-441',
      incertidumbre_declarada: '± 0.02 unidades pH',
      costo_cop: 920000,
      estado: 'Conforme / Aprobado'
    },
    {
      codigo: 'SRV-EQ-2026-03',
      equipo_codigo: 'EQ-LAB-005',
      equipo_nombre: 'Incubadora DBO5 Binder KB 240',
      tipo_servicio: 'Calificación Térmica y Mapeo (9 sensores)',
      proveedor: 'Metrología Termodinámica S.A.S.',
      fecha_ejecucion: '2026-07-10',
      proximo_servicio: '2027-07-10',
      certificado_nro: 'TER-2026-109',
      incertidumbre_declarada: '± 0.15 °C (a 20.0 °C)',
      costo_cop: 1450000,
      estado: 'Conforme / Aprobado'
    }
  ],

  equipos_temperaturas: [
    {
      codigo: 'TEMP-2026-101',
      equipo_codigo: 'REF-MUE-01',
      equipo_nombre: 'Cuarto Frío de Custodia de Muestras Fisicoquímicas',
      fecha: '2026-10-19',
      turno: 'Mañana (08:00 AM)',
      temperatura_registrada: 4.1,
      rango_min: 2.0,
      rango_max: 6.0,
      humedad_relativa: 58,
      termometro_patron: 'PAT-TERM-02 (Trazable NIST)',
      responsable: 'Analista de Recepción',
      cumple: 'Conforme'
    },
    {
      codigo: 'TEMP-2026-102',
      equipo_codigo: 'INC-DBO-01',
      equipo_nombre: 'Incubadora DBO5 #1 (Estándar 20 °C ± 1 °C)',
      fecha: '2026-10-19',
      turno: 'Mañana (08:00 AM)',
      temperatura_registrada: 20.1,
      rango_min: 19.0,
      rango_max: 21.0,
      humedad_relativa: 45,
      termometro_patron: 'PAT-TERM-01 (Trazable ONAC)',
      responsable: 'Analista Fisicoquímico',
      cumple: 'Conforme'
    },
    {
      codigo: 'TEMP-2026-103',
      equipo_codigo: 'INC-MIC-01',
      equipo_nombre: 'Incubadora Microbiológica Coliformes Totales/Fecales (35.0 °C ± 0.5 °C)',
      fecha: '2026-10-19',
      turno: 'Mañana (08:00 AM)',
      temperatura_registrada: 35.1,
      rango_min: 34.5,
      rango_max: 35.5,
      humedad_relativa: 52,
      termometro_patron: 'PAT-TERM-03 (Trazable ONAC)',
      responsable: 'Analista Microbiología',
      cumple: 'Conforme'
    }
  ],

  vehiculos_flota: [
    {
      codigo: 'VEH-EPA-01',
      placa: 'OJK-412',
      tipo: 'Camioneta Doble Cabina 4x4 (Unidad Móvil de Monitoreo)',
      marca_modelo: 'Toyota Hilux 2.8L Diesel 2024',
      capacidad: '5 pasajeros + Neveras Isotérmicas Certificadas',
      conductor_asignado: 'Rafael Hernández (Operador Logístico EPA)',
      kilometraje_actual: 34820,
      gps_id: 'GPS-CTG-001',
      estado: 'Operativo en Ruta'
    },
    {
      codigo: 'VEH-EPA-02',
      placa: 'OJK-589',
      tipo: 'Furgón Laboratorio Móvil de Calidad de Agua y Aire',
      marca_modelo: 'Renault Master Chasis L3H2 2023',
      capacidad: '3 técnicos + Estación Multiparamétrica Integrada',
      conductor_asignado: 'Jorge Luis Pardo',
      kilometraje_actual: 21450,
      gps_id: 'GPS-CTG-002',
      estado: 'Disponible en Sede Manga'
    },
    {
      codigo: 'EMB-EPA-01',
      placa: 'MC-08-1142',
      tipo: 'Lancha Ambiental Estuarina (Bote de Muestreo Acuático)',
      marca_modelo: 'Casco Fibra 24 Pies - Motor Yamaha 115 HP 4T',
      capacidad: '6 tripulantes + Draga Ekman y Botella Kemmerer',
      conductor_asignado: 'Capitán Wilfrido Torres (Licencia DIMAR)',
      kilometraje_actual: 640,
      gps_id: 'AIS-DIMAR-09',
      estado: 'Operativo (Muelle La Bodeguita / Ciénaga)'
    }
  ],

  vehiculos_documentos: [
    {
      codigo: 'DOC-VEH-001',
      vehiculo_placa: 'OJK-412',
      tipo_documento: 'SOAT + Póliza Todo Riesgo Estatal',
      entidad_emisora: 'La Previsora S.A. Compañía de Seguros',
      numero_poliza: 'SOAT-2026-9918231',
      fecha_expedicion: '2026-02-01',
      fecha_vencimiento: '2027-01-31',
      estado: 'Vigente'
    },
    {
      codigo: 'DOC-VEH-002',
      vehiculo_placa: 'OJK-589',
      tipo_documento: 'Certificado de Revisión Técnico-Mecánica y de Emisiones Contaminantes',
      entidad_emisora: 'CDA Distrital de Cartagena',
      numero_poliza: 'RTM-8821044',
      fecha_expedicion: '2026-03-15',
      fecha_vencimiento: '2027-03-14',
      estado: 'Vigente'
    },
    {
      codigo: 'DOC-VEH-003',
      vehiculo_placa: 'MC-08-1142',
      tipo_documento: 'Certificado Nacional de Seguridad y Navegación Marítima',
      entidad_emisora: 'Capitanía de Puerto de Cartagena - DIMAR',
      numero_poliza: 'DIMAR-CTG-2026-089',
      fecha_expedicion: '2026-01-10',
      fecha_vencimiento: '2027-01-09',
      estado: 'Vigente'
    }
  ],

  vehiculos_mantenimientos: [
    {
      codigo: 'MNT-VEH-001',
      vehiculo_placa: 'OJK-412',
      tipo_mantenimiento: 'Preventivo 35.000 km (Filtros, Frenos, Suspensión 4x4)',
      taller_proveedor: 'Automotores Fujiyama Cartagena S.A.',
      fecha_ingreso: '2026-09-28',
      kilometraje: 34500,
      costo_cop: 1680000,
      proximo_kilometraje: 40000,
      estado: 'Completado'
    },
    {
      codigo: 'MNT-VEH-002',
      vehiculo_placa: 'MC-08-1142',
      tipo_mantenimiento: 'Mantenimiento Motor Fuera de Borda 100 Horas + Antifouling Casco',
      taller_proveedor: 'Náutica del Caribe Mamonal S.A.S.',
      fecha_ingreso: '2026-10-04',
      kilometraje: 620,
      costo_cop: 2350000,
      proximo_kilometraje: 720,
      estado: 'Completado'
    }
  ],

  clientes_sucursales: [
    {
      codigo: 'SUC-CLI-001',
      cliente: 'Establecimiento Público Ambiental - EPA Cartagena',
      nit: '806.013.999-2',
      sucursal: 'Sede Principal Manga - Subdirección Técnica y Desarrollo Sostenible',
      direccion: 'Manga, 4ta Avenida Calle 28 #27-05, Cartagena de Indias',
      municipio: 'Cartagena D.T. y C. (Bolívar)',
      coordenadas: '10.4136° N, 75.5364° W',
      telefono: '(605) 6421316',
      estado: 'Activa'
    },
    {
      codigo: 'SUC-CLI-002',
      cliente: 'Aguas de Cartagena S.A. E.S.P. (ACUACAR)',
      nit: '800.252.396-4',
      sucursal: 'Planta de Tratamiento El Bosque / Estación Emisario Submarino Punta Canoa',
      direccion: 'Diagonal 21 # 49-120 Barrio El Bosque',
      municipio: 'Cartagena D.T. y C. (Bolívar)',
      coordenadas: '10.3910° N, 75.5144° W',
      telefono: '(605) 6930000',
      estado: 'Activa'
    },
    {
      codigo: 'SUC-CLI-003',
      cliente: 'Refinería de Cartagena S.A.S. - Ecopetrol',
      nit: '900.112.515-7',
      sucursal: 'Complejo Industrial Mamonal Km 10 - Planta PTAR Industrial',
      direccion: 'Zona Industrial Mamonal Km 10',
      municipio: 'Cartagena D.T. y C. (Bolívar)',
      coordenadas: '10.3175° N, 75.4950° W',
      telefono: '(605) 6688000',
      estado: 'Activa'
    }
  ],

  clientes_contactos: [
    {
      codigo: 'CNT-001',
      cliente: 'Establecimiento Público Ambiental - EPA Cartagena',
      nombre: 'Ing. Mauricio Rodríguez',
      cargo: 'Subdirector Técnico y de Desarrollo Sostenible',
      email: 'subdirecciontecnica@epacartagena.gov.co',
      telefono: '315-742-8890',
      autorizado_informes: 'Sí (Firma Digital)',
      estado: 'Activo'
    },
    {
      codigo: 'CNT-002',
      cliente: 'Aguas de Cartagena S.A. E.S.P. (ACUACAR)',
      nombre: 'Ing. Carlos Mendoza',
      cargo: 'Jefe de Control de Calidad y Vertimientos',
      email: 'cmendoza@acuacar.com',
      telefono: '310-632-4412',
      autorizado_informes: 'Sí (Recepción Oficial)',
      estado: 'Activo'
    },
    {
      codigo: 'CNT-003',
      cliente: 'Sociedad Portuaria Regional de Cartagena (SPRC)',
      nombre: 'Dra. Laura Vélez',
      cargo: 'Coordinadora de Sostenibilidad y Gestión Ambiental',
      email: 'lvelez@puertocartagena.com',
      telefono: '316-890-1123',
      autorizado_informes: 'Sí (Recepción Oficial)',
      estado: 'Activo'
    }
  ],

  clientes_listas_precios: [
    {
      codigo: 'TAR-2026-001',
      nombre: 'Tarifario Oficial EPA Cartagena 2026 (Resolución Distrital UVT)',
      tipo_cliente: 'Entidades Públicas y Vigilancia Ambiental',
      moneda: 'COP',
      descuento_maximo_pct: 0,
      vigencia_desde: '2026-01-01',
      vigencia_hasta: '2026-12-31',
      ensayos_incluidos: 36,
      valor_base_promedio: 115000,
      estado: 'Vigente'
    },
    {
      codigo: 'TAR-2026-002',
      nombre: 'Lista Corporativa Sector Industrial Mamonal y Portuario 2026',
      tipo_cliente: 'Sector Privado / Industrial (Res. 0631 y 0883 MADS)',
      moneda: 'COP',
      descuento_maximo_pct: 10,
      vigencia_desde: '2026-01-01',
      vigencia_hasta: '2026-12-31',
      ensayos_incluidos: 45,
      valor_base_promedio: 148000,
      estado: 'Vigente'
    }
  ],

  clientes_paquetes: [
    {
      codigo: 'PAQ-AMB-001',
      nombre: 'Paquete Vertimientos Domésticos e Industriales (Resolución 0631 de 2015 MADS)',
      matriz: 'Agua Residual Doméstica / No Doméstica',
      parametros: 'pH, Temperatura, DBO5, DQO, SST, SSED, Aceites y Grasas, SAAM, Fósforo Total, Nitrógeno Total, Coliformes',
      norma_referencia: 'Resolución 0631 de 2015 MADS',
      tiempo_entrega_dias: 8,
      valor_paquete_cop: 985000,
      estado: 'Activo'
    },
    {
      codigo: 'PAQ-AMB-002',
      nombre: 'Paquete Monitoreo Estuarino y Marino Costero (REDCAM / Res. 0883 de 2018)',
      matriz: 'Agua Marina y Estuarina (Bahía de Cartagena / Ciénaga de la Virgen)',
      parametros: 'Oxígeno Disuelto, Salinidad, Conductividad, pH, Turbiedad, Nitratos, Fosfatos, Clorofila-a, Enterococos, Coliformes Termotolerantes',
      norma_referencia: 'Resolución 0883 de 2018 / Protocolo INVEMAR-IDEAM',
      tiempo_entrega_dias: 7,
      valor_paquete_cop: 1120000,
      estado: 'Activo'
    },
    {
      codigo: 'PAQ-AMB-003',
      nombre: 'Paquete Agua Potable y Consumo Humano (Resolución 2115 de 2007 - IRCA)',
      matriz: 'Agua Tratada / Potable',
      parametros: 'Color Aparente, Turbiedad, pH, Cloro Residual Libre, Alcalinidad, Dureza Total, Hierro, Cloruros, Sulfatos, E. coli, Coliformes Totales',
      norma_referencia: 'Resolución 2115 de 2007 MinSalud / MAVDT',
      tiempo_entrega_dias: 5,
      valor_paquete_cop: 690000,
      estado: 'Activo'
    },
    {
      codigo: 'PAQ-AMB-004',
      nombre: 'Paquete Físico-Químico Básico en Cuerpos de Agua',
      matriz: 'Agua Superficial / Canales y Caños',
      parametros: 'pH, Temperatura, Oxígeno Disuelto, Conductividad, Turbiedad, Sólidos Suspendidos Totales (SST)',
      norma_referencia: 'Standard Methods 24th Ed. / Criterios Calidad Decreto 1076 de 2015',
      tiempo_entrega_dias: 3,
      valor_paquete_cop: 320000,
      estado: 'Activo'
    },
    {
      codigo: 'PAQ-AMB-005',
      nombre: 'Paquete Microbiológico Indicadores de Contaminación Fecal',
      matriz: 'Agua Superficial, Marina y Recreativa',
      parametros: 'Coliformes Totales, Escherichia coli, Enterococos Fecales',
      norma_referencia: 'Standard Methods 9223B / 9230D - Acreditación ONAC',
      tiempo_entrega_dias: 3,
      valor_paquete_cop: 195000,
      estado: 'Activo'
    },
    {
      codigo: 'PAQ-AMB-006',
      nombre: 'Paquete Hidrocarburos e Hidrobiológicos Bahía de Cartagena',
      matriz: 'Agua Marina Costera e Industrial',
      parametros: 'Hidrocarburos Totales (TPH), Grasas y Aceites, Fitoplancton y Zooplancton',
      norma_referencia: 'EPA 8015C / Standard Methods 10200 / Res. 0883',
      tiempo_entrega_dias: 7,
      valor_paquete_cop: 760000,
      estado: 'Activo'
    }
  ],

  tarifario_ensayos: [
    {
      codigo: 'ENS-001',
      nombre: 'pH (Potencial de Hidrógeno in situ y laboratorio)',
      metodo: 'SM 4500-H+ B (Electrométrico con electrodo combinado)',
      matriz: 'Aguas residuales, superficiales, marinas y potables',
      unidad: 'Unidades pH',
      valor_ensayo_cop: 38000,
      tiempo_entrega_dias: 1,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-002',
      nombre: 'Demanda Bioquímica de Oxígeno (DBO5)',
      metodo: 'SM 5210 B (Incubación 5 días a 20°C con electrodo de OD)',
      matriz: 'Aguas residuales domésticas, no domésticas y superficiales',
      unidad: 'mg/L O2',
      valor_ensayo_cop: 125000,
      tiempo_entrega_dias: 6,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-003',
      nombre: 'Demanda Química de Oxígeno (DQO)',
      metodo: 'SM 5220 D (Digestión reflujo cerrado / Espectrofotometría)',
      matriz: 'Aguas residuales industriales y vertimientos',
      unidad: 'mg/L O2',
      valor_ensayo_cop: 98000,
      tiempo_entrega_dias: 2,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-004',
      nombre: 'Sólidos Suspendidos Totales (SST)',
      metodo: 'SM 2540 D (Gravimétrico desecado a 103-105°C)',
      matriz: 'Aguas residuales, superficiales y marinas',
      unidad: 'mg/L',
      valor_ensayo_cop: 48000,
      tiempo_entrega_dias: 2,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-005',
      nombre: 'Grasas y Aceites (G&A)',
      metodo: 'SM 5520 B (Extracción Soxhlet / Gravimetría partición)',
      matriz: 'Aguas residuales no domésticas y cuerpos marinos receptor',
      unidad: 'mg/L',
      valor_ensayo_cop: 140000,
      tiempo_entrega_dias: 3,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-006',
      nombre: 'Turbiedad',
      metodo: 'SM 2130 B (Nefelométrico)',
      matriz: 'Agua potable, superficial y estuarina',
      unidad: 'NTU',
      valor_ensayo_cop: 32000,
      tiempo_entrega_dias: 1,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-007',
      nombre: 'Conductividad Eléctrica',
      metodo: 'SM 2510 B (Conductímetro de celda con compensación 25°C)',
      matriz: 'Todas las matrices líquidas',
      unidad: 'µS/cm',
      valor_ensayo_cop: 32000,
      tiempo_entrega_dias: 1,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-008',
      nombre: 'Oxígeno Disuelto (OD in situ)',
      metodo: 'SM 4500-O G (Electrodo de membrana luminescente óptico)',
      matriz: 'Aguas superficiales, estuarinas y marinas',
      unidad: 'mg/L O2',
      valor_ensayo_cop: 40000,
      tiempo_entrega_dias: 1,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-009',
      nombre: 'Temperatura in situ',
      metodo: 'SM 2550 B (Termómetro digital calibrado trazabilidad INM)',
      matriz: 'In situ campo / todas las matrices',
      unidad: '°C',
      valor_ensayo_cop: 25000,
      tiempo_entrega_dias: 1,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-010',
      nombre: 'Sólidos Sedimentables (SSED)',
      metodo: 'SM 2540 F (Lectura volumétrica cono Imhoff 1 hora)',
      matriz: 'Aguas residuales domésticas y no domésticas',
      unidad: 'mL/L',
      valor_ensayo_cop: 35000,
      tiempo_entrega_dias: 1,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-011',
      nombre: 'Coliformes Totales y Escherichia coli',
      metodo: 'SM 9223 B (Sustrato Definido Colilert / Cuantificación NMP)',
      matriz: 'Agua potable, recreativa, superficial y estuarina',
      unidad: 'NMP/100 mL',
      valor_ensayo_cop: 75000,
      tiempo_entrega_dias: 2,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-012',
      nombre: 'Enterococos Fecales',
      metodo: 'SM 9230 D (Fluorogénico Enterolert / Cuantificación NMP)',
      matriz: 'Agua marina costera y estuarina (Bahía y Ciénaga)',
      unidad: 'NMP/100 mL',
      valor_ensayo_cop: 82000,
      tiempo_entrega_dias: 2,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-013',
      nombre: 'Cloro Residual Libre y Total',
      metodo: 'SM 4500-Cl G (Colorimétrico con DPD)',
      matriz: 'Agua tratada para consumo humano y descargas desinfectadas',
      unidad: 'mg/L Cl2',
      valor_ensayo_cop: 35000,
      tiempo_entrega_dias: 1,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-014',
      nombre: 'Nitrógeno Total Kjeldahl (NTK)',
      metodo: 'SM 4500-Norg B (Macro-Kjeldahl / Digestión y Titulación)',
      matriz: 'Aguas residuales y cuerpos de agua receptores',
      unidad: 'mg/L N',
      valor_ensayo_cop: 92000,
      tiempo_entrega_dias: 3,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-015',
      nombre: 'Fósforo Total',
      metodo: 'SM 4500-P B / E (Digestión persulfato / Ácido ascórbico)',
      matriz: 'Aguas residuales, estuarinas y superficiales',
      unidad: 'mg/L P',
      valor_ensayo_cop: 78000,
      tiempo_entrega_dias: 3,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-016',
      nombre: 'Hidrocarburos Totales de Petróleo (TPH)',
      metodo: 'EPA 8015C (Cromatografía de Gases con detector FID)',
      matriz: 'Agua marina, residual industrial y sedimentos',
      unidad: 'mg/L',
      valor_ensayo_cop: 210000,
      tiempo_entrega_dias: 5,
      acreditacion: 'Acreditado IDEAM / Subcontratación Calificada',
      estado: 'Vigente'
    },
    {
      codigo: 'ENS-017',
      nombre: 'Metales Pesados (Plomo, Cadmio, Cromo por Absorción Atómica)',
      metodo: 'SM 3111 B (Llama) / SM 3113 B (Horno de Grafito)',
      matriz: 'Aguas residuales industriales, marinas y potables',
      unidad: 'mg/L',
      valor_ensayo_cop: 185000,
      tiempo_entrega_dias: 5,
      acreditacion: 'Acreditado ONAC / IDEAM',
      estado: 'Vigente'
    }
  ],

  cotizaciones: [
    {
      codigo: 'COT-2026-001',
      fecha: '2026-10-02',
      cliente: 'Sociedad Portuaria Regional de Cartagena (SPRC)',
      nit: '800.200.969-1',
      contacto: 'Dra. Laura Vélez',
      proyecto: 'Monitoreo Ambiental Trimestral Dársena de Maniobras Bahía de Cartagena',
      paquete: 'PAQ-AMB-002 (6 Estaciones Estuarinas + Muestreo Acreditado)',
      cantidad_muestras: 6,
      subtotal_cop: 6720000,
      iva_cop: 1276800,
      total_cop: 7996800,
      validez_dias: 30,
      estado: 'Aprobada por Cliente',
      responsable_comercial: 'Dirección Técnica EPA',
      revision_capacidad_iso71: 'Verificado: Métodos acreditados ONAC/IDEAM, equipos calibrados y personal disponible.'
    },
    {
      codigo: 'COT-2026-002',
      fecha: '2026-10-10',
      cliente: 'Aguas de Cartagena S.A. E.S.P. (ACUACAR)',
      nit: '800.252.396-4',
      contacto: 'Ing. Carlos Mendoza',
      proyecto: 'Caracterización Fisicoquímica y Microbiológica Descargas Cuenca Ciénaga de la Virgen',
      paquete: 'PAQ-AMB-001 (4 Puntos de Monitoreo)',
      cantidad_muestras: 4,
      subtotal_cop: 3940000,
      iva_cop: 748600,
      total_cop: 4688600,
      validez_dias: 30,
      estado: 'En Revisión Cliente',
      responsable_comercial: 'Coordinación Comercial Laboratorio',
      revision_capacidad_iso71: 'Verificado conforme ISO/IEC 17025 Cláusula 7.1 (Revisión de solicitudes, ofertas y contratos).'
    }
  ],

  personal_expedientes: [
    {
      codigo: 'EXP-PER-001',
      nombre_completo: 'Dr. Álvaro José Martínez',
      cargo: 'Director Técnico del Laboratorio Ambiental',
      profesion: 'Químico Farmacéutico / Magíster en Ciencias Ambientales',
      tarjeta_profesional: 'QF-18924-COL',
      experiencia_anios: 12,
      metodos_autorizados: 'Autorización Global de Emisión de Informes, Revisión Crítica y Validación Analítica',
      fecha_ultima_evaluacion: '2026-06-15',
      calificacion_competencia: '99.2% (Competente Nivel Experto)',
      compromiso_imparcialidad: 'Firmado Vigente 2026 (ISO 17025 Cláusula 4.1 y 4.2)',
      estado: 'Autorizado Vigente'
    },
    {
      codigo: 'EXP-PER-002',
      nombre_completo: 'Ing. María Fernanda Gómez',
      cargo: 'Analista Líder de Fisicoquímica de Aguas',
      profesion: 'Química Industrial - Universidad de Cartagena',
      tarjeta_profesional: 'PQ-44512-CSI',
      experiencia_anios: 7,
      metodos_autorizados: 'SM 5210-B (DBO5), SM 5220-D (DQO), SM 2540-D (SST), SM 4500-P, Espectrofotometría UV-Vis',
      fecha_ultima_evaluacion: '2026-07-20',
      calificacion_competencia: '96.5% (Autorizada Independiente)',
      compromiso_imparcialidad: 'Firmado Vigente 2026',
      estado: 'Autorizado Vigente'
    },
    {
      codigo: 'EXP-PER-003',
      nombre_completo: 'Biól. Andrés Felipe Morales',
      cargo: 'Analista Especialista en Microbiología e Hidrobiología',
      profesion: 'Biólogo Marino / Microbiólogo',
      tarjeta_profesional: 'CB-30119-COL',
      experiencia_anios: 6,
      metodos_autorizados: 'SM 9222-B/D (Filtración por Membrana Coliformes), SM 9223-B (Sustrato Definido E. coli), Clorofila-a',
      fecha_ultima_evaluacion: '2026-08-05',
      calificacion_competencia: '97.0% (Autorizado Independiente)',
      compromiso_imparcialidad: 'Firmado Vigente 2026',
      estado: 'Autorizado Vigente'
    }
  ],

  personal_capacitaciones: [
    {
      codigo: 'CAP-2026-001',
      tema: 'Estimación de la Incertidumbre de Medición en Ensayos Fisicoquímicos y Microbiológicos (GUM / Eurachem)',
      entidad_formadora: 'Organismo Nacional de Acreditación de Colombia (ONAC)',
      intensidad_horas: 24,
      fecha_realizacion: '2026-05-18',
      asistentes: 'Equipo Técnico Completo (8 profesionales)',
      evaluacion_eficacia: 'Aprobada (Implementación de nuevas hojas de cálculo validadas)',
      estado: 'Ejecutada y Evaluada'
    },
    {
      codigo: 'CAP-2026-002',
      tema: 'Aseguramiento Metrológico y Buenas Prácticas de Muestreo en Aguas Superficiales y Marinas',
      entidad_formadora: 'IDEAM - Subdirección de Hidrología y Calidad Ambiental',
      intensidad_horas: 16,
      fecha_realizacion: '2026-08-22',
      asistentes: 'Operadores de Muestreo y Analistas de Recepción',
      evaluacion_eficacia: 'Aprobada (0 desviaciones en auditoría de campo)',
      estado: 'Ejecutada y Evaluada'
    }
  ],

  personal_externo: [
    {
      codigo: 'EXT-PER-001',
      nombre_completo: 'Ing. Roberto Carlos Pineda',
      empresa: 'Metrología Analítica de Colombia S.A.S.',
      rol_externo: 'Especialista Metrólogo de Calibración (Espectrofotometría y Balanzas)',
      acreditacion_verificada: 'ONAC 19-LAC-014 Vigente',
      acuerdo_confidencialidad: 'NDA-EPA-2026-019 Firmado',
      supervisor_interno: 'Director Técnico EPA',
      estado: 'Habilitado'
    },
    {
      codigo: 'EXT-PER-002',
      nombre_completo: 'Dra. Claudia Patricia Restrepo',
      empresa: 'Consultoría de Calidad ISO/IEC 17025',
      rol_externo: 'Auditora Líder Interna Independiente ISO/IEC 17025:2017',
      acreditacion_verificada: 'Certificado Auditor Líder IRCA / ONAC',
      acuerdo_confidencialidad: 'NDA-EPA-2026-022 Firmado',
      supervisor_interno: 'Coordinador de Calidad SGC',
      estado: 'Habilitado'
    }
  ],

  operaciones_planes: [
    {
      codigo: 'PLAN-MON-2026-10',
      nombre_campana: 'Red de Monitoreo de Calidad Hídrica Ciénaga de la Virgen y Caños Internos - Octubre 2026',
      cuerpo_agua: 'Ciénaga de la Virgen / Caño Juan Angola / Laguna del Cabrero',
      estaciones_programadas: 'Estación La Bocana, Puerto Cootransflucab, Virgen del Carmen, Caño Juan Angola Puente',
      fecha_programada: '2026-10-22',
      vehiculo_asignado: 'EMB-EPA-01 (Lancha Ambiental) + VEH-EPA-01',
      lider_campo: 'Coordinador de Muestreo EPA',
      norma_objetivo: 'Seguimiento Plan Maestro de Restauración Ecológica EPA Cartagena',
      estado: 'Programado y Alistado'
    },
    {
      codigo: 'PLAN-MON-2026-11',
      nombre_campana: 'Vigilancia Ambiental de Vertimientos Zona Industrial Mamonal y Bahía de Cartagena',
      cuerpo_agua: 'Bahía de Cartagena (Sector Industrial Mamonal - Pasacaballos)',
      estaciones_programadas: 'E1-Mamonal Norte, E2-Ceballos, E3-Bocachica, E4-Canal del Dique Desembocadura',
      fecha_programada: '2026-10-28',
      vehiculo_asignado: 'VEH-EPA-02 (Furgón Laboratorio Móvil)',
      lider_campo: 'Ing. Operador de Campo EPA',
      norma_objetivo: 'Resolución 0631 de 2015 / Resolución 0883 de 2018 MADS',
      estado: 'En Alistamiento de Envases'
    }
  ],

  operaciones_reportes_campo: [
    {
      codigo: 'RCAM-2026-041',
      plan_asociado: 'PLAN-MON-2026-10',
      estacion: 'Estación La Bocana - Ciénaga de la Virgen',
      fecha_hora_toma: '2026-10-15 09:30',
      condicion_climatica: 'Soleado, Marea Alta Entrante, Viento NE 12 km/h',
      ph_insitu: 8.12,
      temperatura_agua_c: 28.6,
      oxigeno_disuelto_mgl: 6.45,
      conductividad_uscm: 42800,
      observaciones_campo: 'Toma realizada a 0.5 m de profundidad. Preservación inmediata en hielo a 3.8 °C. Blanco de viaje incluido.',
      responsable_toma: 'Operador de Muestreo EPA',
      estado: 'Entregado a Recepción'
    },
    {
      codigo: 'RCAM-2026-042',
      plan_asociado: 'PLAN-MON-2026-10',
      estacion: 'Caño Juan Angola - Sector El Toril',
      fecha_hora_toma: '2026-10-15 11:15',
      condicion_climatica: 'Parcialmente Nublado, Marea Estacionaria',
      ph_insitu: 7.54,
      temperatura_agua_c: 29.4,
      oxigeno_disuelto_mgl: 3.82,
      conductividad_uscm: 28500,
      observaciones_campo: 'Presencia moderada de material flotante orgánico. Sellos de seguridad intactos.',
      responsable_toma: 'Operador de Muestreo EPA',
      estado: 'Entregado a Recepción'
    }
  ],

  recepcion_subcontratacion: [
    {
      codigo: 'SUB-2026-001',
      muestra_codigo: 'MUE-2026-105',
      parametro_subcontratado: 'Mercurio Total y Metales Pesados (ICP-MS: Pb, Cd, Cr, As)',
      laboratorio_aliado: 'Laboratorio Químico Ambiental Hidrolab Colombia S.A.S.',
      acreditacion_aliado: 'IDEAM Res. 1044 / ONAC 18-LAB-009 Vigente',
      motivo_subcontratacion: 'Parámetro especializado por ICP-MS con autorización expresa escrita del cliente (ISO 17025 Cláusula 6.6 / 7.1).',
      fecha_envio: '2026-10-11',
      temperatura_recepcion_aliado: '3.6 °C (Conforme)',
      estado: 'Resultados Recibidos y Verificados'
    },
    {
      codigo: 'SUB-2026-002',
      muestra_codigo: 'MUE-2026-118',
      parametro_subcontratado: 'Hidrocarburos Aromáticos Policíclicos (HAPs por GC-MS)',
      laboratorio_aliado: 'Centro de Investigaciones Marinas y Costeras INVEMAR - LABCAM',
      acreditacion_aliado: 'IDEAM / ONAC Vigente',
      motivo_subcontratacion: 'Ensayo cromatográfico especializado en matriz de sedimento marino.',
      fecha_envio: '2026-10-16',
      temperatura_recepcion_aliado: '2.9 °C (Conforme)',
      estado: 'En Análisis en Laboratorio Aliado'
    }
  ],

  inventario_controlados: [
    {
      codigo: 'CTRL-QMC-001',
      sustancia: 'Ácido Sulfúrico Concentrado 95-98% Grado Reactivo ACS (Merck)',
      cas: '7664-93-9',
      tipo_control: 'Sustancia Controlada Ministerio de Justicia / SICOQ',
      uso_analitico: 'Preservación de muestras en campo (DQO, Nitrógeno, Fósforo) y digestión ácida',
      lote: 'K54192883',
      stock_disponible_ml: 4500,
      consumo_mes_ml: 650,
      ubicacion_segura: 'Gabinete Cortafuegos de Ácidos Bajo Llave - Almacén EPA',
      responsable_custodia: 'Líder de Fisicoquímica',
      estado: 'Controlado al Día (SICOQ)'
    },
    {
      codigo: 'CTRL-QMC-002',
      sustancia: 'Triclorometano (Cloroformo) Grado HPLC / Análisis de Aceites',
      cas: '67-66-3',
      tipo_control: 'Sustancia Controlada SICOQ - Solvente Halogenado',
      uso_analitico: 'Extracción líquido-líquido controlada',
      lote: 'I1209841',
      stock_disponible_ml: 2000,
      consumo_mes_ml: 250,
      ubicacion_segura: 'Gabinete Ventilado de Solventes Controlados',
      responsable_custodia: 'Director Técnico',
      estado: 'Controlado al Día (SICOQ)'
    },
    {
      codigo: 'CTRL-QMC-003',
      sustancia: 'Permanganato de Potasio Grado Analítico ACS',
      cas: '7722-64-7',
      tipo_control: 'Precursor Químico Controlado SICOQ',
      uso_analitico: 'Valoraciones redox y preparación de estándares de oxidación',
      lote: 'A881920',
      stock_disponible_ml: 500,
      consumo_mes_ml: 45,
      ubicacion_segura: 'Bóveda de Oxidantes Bajo Doble Llave',
      responsable_custodia: 'Líder de Fisicoquímica',
      estado: 'Controlado al Día (SICOQ)'
    }
  ],

  lab_desecho_muestras: [
    {
      codigo: 'DES-MUE-2026-01',
      lote_muestras: 'MUE-2026-040 al MUE-2026-065 (26 contramuestras retenidas)',
      matriz: 'Aguas Superficiales y Residuales Tratadas',
      fecha_ingreso_original: '2026-09-01',
      fecha_disposicion: '2026-10-16',
      tratamiento_previo: 'Neutralización de pH (6.5 - 7.5) e inactivación en autoclave a 121 °C por 30 min para residuos microbiológicos',
      gestor_ambiental: 'Veolia Aseo Cartagena / Ecocapital RESPEL (Licencia Ambiental Vigente)',
      acta_respel_nro: 'ACTA-RESPEL-2026-774',
      autorizado_por: 'Director Técnico',
      estado: 'Dispuesto con Certificado RESPEL'
    },
    {
      codigo: 'DES-MUE-2026-02',
      lote_muestras: 'Viales agotados de DQO (Dicromato de Potasio / Sulfato de Plata / Mercurio)',
      matriz: 'Residuo Peligroso Químico Corrosivo y Ecotóxico (Y22 / Y29)',
      fecha_ingreso_original: '2026-08-15',
      fecha_disposicion: '2026-10-18',
      tratamiento_previo: 'Segregación en garrafas de PEAD etiquetadas según SGA y almacenamiento en cuarto RESPEL',
      gestor_ambiental: 'Tecniamsa S.A. E.S.P. - Gestor Autorizado RESPEL',
      acta_respel_nro: 'ACTA-RESPEL-2026-812',
      autorizado_por: 'Coordinador Ambiental y SGC',
      estado: 'Dispuesto con Certificado RESPEL'
    }
  ],

  lab_informes_tecnicos: [
    {
      codigo: 'INF-EPA-2026-089',
      muestra_codigo: 'MUE-2026-089',
      cliente: 'Establecimiento Público Ambiental - EPA Cartagena',
      estacion: 'Ciénaga de la Virgen - Sector La Bocana',
      fecha_emision: '2026-10-14',
      norma_evaluada: 'Decreto 1076 de 2015 / Objetivos de Calidad Ciénaga de la Virgen',
      concepto_conformidad: 'CONFORME: Oxígeno Disuelto (6.45 mg/L) y pH (8.12) cumplen criterios de preservación de flora y fauna estuarina.',
      regla_decision_iso: 'Regla de Aceptación Simple (ILAC-G8:09/2019) considerando incertidumbre expandida U (k=2, 95%)',
      firmado_por: 'Dr. Álvaro José Martínez - Director Técnico',
      sello_acreditacion: 'ONAC / IDEAM Vigente - Firma Digital SHA-256',
      estado: 'Emitido y Entregado'
    },
    {
      codigo: 'INF-EPA-2026-094',
      muestra_codigo: 'MUE-2026-094',
      cliente: 'Sociedad Portuaria Regional de Cartagena (SPRC)',
      estacion: 'Dársena Terminal Manga - Bahía de Cartagena',
      fecha_emision: '2026-10-18',
      norma_evaluada: 'Resolución 0883 de 2018 MADS (Vertimientos a Cuerpos de Agua Marinos)',
      concepto_conformidad: 'CONFORME: SST (18.4 mg/L < 50 mg/L), DBO5 (22.0 mg/L < 100 mg/L) y Grasas (4.2 mg/L < 10 mg/L) dentro de límites máximos permisibles.',
      regla_decision_iso: 'Regla de Guarda Conservadora con Banda de Incertidumbre U (k=2)',
      firmado_por: 'Dr. Álvaro José Martínez - Director Técnico',
      sello_acreditacion: 'ONAC / IDEAM Vigente - Firma Digital SHA-256',
      estado: 'Emitido y Entregado'
    }
  ],

  dir_normas: [
    {
      codigo: 'NRM-COL-0631',
      nombre: 'Resolución 0631 de 2015 - Ministerio de Ambiente y Desarrollo Sostenible (MADS)',
      alcance_matriz: 'Vertimientos Puntuales a Cuerpos de Aguas Superficiales y Alcantarillado Público',
      parametros_regulados: 'pH (6.0-9.0), DBO5 (≤90 mg/L DOM), DQO (≤180 mg/L DOM), SST (≤90 mg/L), Grasas y Aceites (≤20 mg/L)',
      regla_decision: 'Declaración de conformidad según ILAC-G8 / ISO 17025 Cláusula 7.8.6',
      vigencia: 'Vigente Nacional',
      estado: 'Activa'
    },
    {
      codigo: 'NRM-COL-0883',
      nombre: 'Resolución 0883 de 2018 - MADS (Vertimientos a Cuerpos de Agua Marinos)',
      alcance_matriz: 'Aguas Marinas y Estuarinas (Bahía de Cartagena, Mar Caribe, Zona Costera)',
      parametros_regulados: 'pH (6.0-9.0), Temperatura (<40°C), DBO5, DQO, SST, Hidrocarburos Totales, Metales, Coliformes',
      regla_decision: 'Evaluación directa contra Límite Máximo Permisible (LMP)',
      vigencia: 'Vigente Nacional',
      estado: 'Activa'
    },
    {
      codigo: 'NRM-COL-2115',
      nombre: 'Resolución 2115 de 2007 - MinSalud y MAVDT (Calidad de Agua para Consumo Humano - IRCA)',
      alcance_matriz: 'Agua Potable y Sistemas de Abastecimiento',
      parametros_regulados: 'Turbiedad (≤2 UNT), Color Aparente (≤15 UPC), pH (6.5-9.0), Cloro Residual (0.3-2.0 mg/L), E. coli (0 UFC/100mL)',
      regla_decision: 'Cálculo automático de puntaje de riesgo IRCA (0% - 5% Sin Riesgo)',
      vigencia: 'Vigente Nacional',
      estado: 'Activa'
    }
  ],

  dir_ensayos_analistas: [
    {
      codigo: 'AUT-ANA-001',
      analista: 'Ing. María Fernanda Gómez',
      ensayo: 'Demanda Bioquímica de Oxígeno (DBO5) - Incubación 5 días a 20°C',
      metodo: 'Standard Methods 5210-B (24th Ed.)',
      limite_cuantificacion: '2.0 mg O2/L',
      incertidumbre_expandida: '± 8.4% (k=2)',
      r_r_precision: 'RSD 3.2% (Cumple < 10%)',
      fecha_autorizacion: '2026-01-15',
      estado: 'Autorizado ONAC/IDEAM'
    },
    {
      codigo: 'AUT-ANA-002',
      analista: 'Ing. María Fernanda Gómez',
      ensayo: 'Demanda Química de Oxígeno (DQO) - Reflujo Cerrado Colorimétrico',
      metodo: 'Standard Methods 5220-D (24th Ed.)',
      limite_cuantificacion: '10.0 mg O2/L',
      incertidumbre_expandida: '± 5.6% (k=2)',
      r_r_precision: 'RSD 2.1% (Cumple < 5%)',
      fecha_autorizacion: '2026-01-15',
      estado: 'Autorizado ONAC/IDEAM'
    },
    {
      codigo: 'AUT-ANA-003',
      analista: 'Biól. Andrés Felipe Morales',
      ensayo: 'Coliformes Totales y Escherichia coli por Filtración por Membrana',
      metodo: 'Standard Methods 9222-B / 9222-J (24th Ed.)',
      limite_cuantificacion: '1 UFC / 100 mL',
      incertidumbre_expandida: '± 0.18 log10 (k=2)',
      r_r_precision: 'Duplicados dentro de límite de Poisson 95%',
      fecha_autorizacion: '2026-02-01',
      estado: 'Autorizado ONAC/IDEAM'
    }
  ],

  dir_parametros_equipos: [
    {
      codigo: 'PEQ-001',
      parametro: 'DQO, Nitratos, Nitritos, Fósforo Total, Sulfatos, Color Real',
      metodo: 'SM 5220-D / SM 4500-NO3 / SM 4500-P-E',
      equipo_principal: 'Espectrofotómetro UV-Vis HACH DR6000 (EQ-LAB-001)',
      equipo_auxiliar: 'Termorreactor HACH DRB200 (150 °C ± 2 °C) + Micropipetas Calibradas',
      patron_verificacion: 'Estándar Primario Biftalato de Potasio (KHP) NIST SRM 84L',
      estado_trazabilidad: 'Trazable al SI (Vigente)'
    },
    {
      codigo: 'PEQ-002',
      parametro: 'Sólidos Suspendidos Totales (SST) y Sólidos Totales (ST)',
      metodo: 'Standard Methods 2540-D / 2540-B',
      equipo_principal: 'Balanza Analítica Sartorius Quintix 224-1S (Resolución 0.1 mg)',
      equipo_auxiliar: 'Horno de Secado Memmert UF110 (103 - 105 °C) + Desecador con Sílica Gel',
      patron_verificacion: 'Juego de Pesas Patrón Clase E2 OIML (100 mg, 10 g, 100 g)',
      estado_trazabilidad: 'Trazable al SI (Vigente)'
    },
    {
      codigo: 'PEQ-003',
      parametro: 'pH, Conductividad Eléctrica, Oxígeno Disuelto y Temperatura In-Situ',
      metodo: 'SM 4500-H+ B / SM 2510-B / SM 4500-O G (Luminiscencia LDO)',
      equipo_principal: 'Multiparámetro Digital HACH HQ40d con Sondas Inteligentes',
      equipo_auxiliar: 'Agitador Magnético y Termómetro Patrón Digital',
      patron_verificacion: 'Buffers Certificados pH 4.01, 7.00 y 10.01 + Solución KCl 1413 µS/cm',
      estado_trazabilidad: 'Trazable al SI (Vigente)'
    }
  ],

  dir_tipos_informes: [
    {
      codigo: 'TINF-001',
      nombre: 'Informe Oficial de Resultados Acreditado ONAC / IDEAM (Completo con Incertidumbre)',
      codigo_formato_sgc: 'F-DIR-008 Versión 05',
      incluye_declaracion_conformidad: 'Sí (Bajo autorización de cliente y regla de decisión documentada)',
      incluye_incertidumbre: 'Sí (Obligatorio en todos los parámetros acreditados)',
      firma_requerida: 'Director Técnico (Firma Criptográfica SHA-256)',
      estado: 'Vigente'
    },
    {
      codigo: 'TINF-002',
      nombre: 'Boletín Técnico de Vigilancia Ambiental Distrital (EPA Cartagena - Red Ciénaga y Bahía)',
      codigo_formato_sgc: 'F-DIR-012 Versión 03',
      incluye_declaracion_conformidad: 'Sí (Comparación frente a Objetivos de Calidad Hídrica e ICAM)',
      incluye_incertidumbre: 'Sí (Resumen estadístico e histórico de estación)',
      firma_requerida: 'Director Técnico + Subdirector Técnico EPA',
      estado: 'Vigente'
    }
  ],

  admin_ordenes: [
    {
      codigo: 'OC-2026-048',
      fecha_emision: '2026-10-03',
      proveedor: 'Merck S.A. Colombia (MilliporeSigma)',
      nit_proveedor: '860.000.398-6',
      concepto: 'Adquisición de Materiales de Referencia Certificados (MRC), Medios de Cultivo m-Endo y Reactivos ACS',
      evaluacion_iso66: 'Proveedor Evaluado 98/100 (Certificados ISO 17034 e ISO/IEC 17025 adjuntos por lote)',
      valor_total_cop: 14850000,
      rubro_presupuestal: 'Inversión Ambiental Laboratorio EPA 2026',
      estado: 'Recibida y Verificada en Almacén'
    },
    {
      codigo: 'OC-2026-052',
      fecha_emision: '2026-10-12',
      proveedor: 'Hach Colombia S.A.S.',
      nit_proveedor: '900.415.220-1',
      concepto: 'Compra de Celdas de Reacción DQO Rango Bajo/Alto, Sondas LDO y Estándares de Turbiedad StablCal',
      evaluacion_iso66: 'Proveedor Evaluado 97/100 (Trazabilidad NIST garantizada)',
      valor_total_cop: 9420000,
      rubro_presupuestal: 'Dotación Insumos Críticos Laboratorio',
      estado: 'En Tránsito de Entrega'
    }
  ],

  admin_facturas: [
    {
      codigo: 'FEV-EPA-2026-112',
      cotizacion_asociada: 'COT-2026-001',
      cliente: 'Sociedad Portuaria Regional de Cartagena (SPRC)',
      nit: '800.200.969-1',
      fecha_emision: '2026-10-18',
      fecha_vencimiento: '2026-11-17',
      subtotal_cop: 6720000,
      iva_cop: 1276800,
      total_cop: 7996800,
      cufe_dian: 'CUFE-99182736451092837465-DIAN-2026',
      estado_pago: 'Pagada / Recaudada'
    },
    {
      codigo: 'FEV-EPA-2026-115',
      cotizacion_asociada: 'COT-2026-002',
      cliente: 'Aguas de Cartagena S.A. E.S.P. (ACUACAR)',
      nit: '800.252.396-4',
      fecha_emision: '2026-10-19',
      fecha_vencimiento: '2026-11-18',
      subtotal_cop: 3940000,
      iva_cop: 748600,
      total_cop: 4688600,
      cufe_dian: 'CUFE-77382910485761239011-DIAN-2026',
      estado_pago: 'Pendiente de Pago (30 días)'
    }
  ],

  admin_actas_entrega: [
    {
      codigo: 'ACT-ENT-2026-089',
      informe_asociado: 'INF-EPA-2026-089',
      cliente: 'Establecimiento Público Ambiental - EPA Cartagena (Subdirección Técnica)',
      receptor_nombre: 'Ing. Mauricio Rodríguez',
      medio_entrega: 'Notificación Electrónica Segura + Descarga Portal LIMS con Firma SHA-256',
      fecha_hora_entrega: '2026-10-14 16:40',
      acuse_recibo: 'Confirmado - IP 186.116.42.19',
      encuesta_satisfaccion: '5.0 / 5.0 (Excelente)',
      estado: 'Entregado y Cerrado'
    },
    {
      codigo: 'ACT-ENT-2026-094',
      informe_asociado: 'INF-EPA-2026-094',
      cliente: 'Sociedad Portuaria Regional de Cartagena (SPRC)',
      receptor_nombre: 'Dra. Laura Vélez',
      medio_entrega: 'Correo Institucional Cifrado + Acta Física Firmada',
      fecha_hora_entrega: '2026-10-18 14:15',
      acuse_recibo: 'Confirmado con Sello de Radicación SPRC-2026-9912',
      encuesta_satisfaccion: '5.0 / 5.0 (Excelente)',
      estado: 'Entregado y Cerrado'
    }
  ],

  admin_proveedores: [
    {
      codigo: 'PRV-2026-001',
      razon_social: 'Merck S.A. Colombia (MilliporeSigma)',
      nit: '860.000.398-6',
      categoria_suministro: 'Materiales de Referencia Certificados (MRC), Reactivos Analíticos y Medios Microbiológicos',
      acreditacion_iso: 'ISO 17034 (Productor MRC) / ISO/IEC 17025 / ISO 9001',
      puntaje_evaluacion: 98.5,
      fecha_evaluacion: '2026-06-10',
      clasificacion_desempeno: 'Proveedor Tipo A (Confiable Preferente)',
      estado: 'Aprobado en Lista Oficial'
    },
    {
      codigo: 'PRV-2026-002',
      razon_social: 'Metrología Analítica de Colombia S.A.S.',
      nit: '900.312.884-5',
      categoria_suministro: 'Servicios de Calibración Acreditada (Masa, Volumen, Temperatura, Óptica, pH)',
      acreditacion_iso: 'Acreditado ONAC 19-LAC-014 bajo ISO/IEC 17025:2017',
      puntaje_evaluacion: 97.0,
      fecha_evaluacion: '2026-07-05',
      clasificacion_desempeno: 'Proveedor Tipo A (Confiable Preferente)',
      estado: 'Aprobado en Lista Oficial'
    },
    {
      codigo: 'PRV-2026-003',
      razon_social: 'NeraLabs / Phenova Proficiency Testing Providers',
      nit: 'EXT-USA-99102',
      categoria_suministro: 'Proveedor de Ensayos de Aptitud (Interlaboratorios de Aguas)',
      acreditacion_iso: 'Acreditado ISO/IEC 17043 (Ensayos de Aptitud)',
      puntaje_evaluacion: 99.0,
      fecha_evaluacion: '2026-05-20',
      clasificacion_desempeno: 'Proveedor Tipo A (Confiable Preferente)',
      estado: 'Aprobado en Lista Oficial'
    }
  ],

  sys_soporte_tickets: [
    {
      codigo: 'TCK-SIS-2026-01',
      fecha_reporte: '2026-10-12',
      usuario_solicitante: 'Ing. María Fernanda Gómez (Analista)',
      modulo_afectado: 'Laboratorio -> Captura de Resultados y Curvas de Calibración',
      prioridad: 'Media',
      descripcion: 'Solicitud de ajuste en número de cifras significativas visibles para Ortofosfatos (3 decimales en mg P/L).',
      solucion_aplicada: 'Actualizado formato de redondeo metrológico y validado contra hoja de cálculo Excel protegida (ISO 17025 Cláusula 7.11.2).',
      responsable_ti: 'Administrador del Sistema LIMS',
      estado: 'Resuelto y Validado'
    },
    {
      codigo: 'TCK-SIS-2026-02',
      fecha_reporte: '2026-10-17',
      usuario_solicitante: 'Dr. Álvaro José Martínez (Director Técnico)',
      modulo_afectado: 'Seguridad y Auditoría -> Control de Sesión Única',
      prioridad: 'Alta',
      descripcion: 'Habilitar bloqueo automático de sesiones concurrentes cuando un usuario inicia sesión en un nuevo equipo del laboratorio.',
      solucion_aplicada: 'Desplegada política de Sesión Única con cierre automático y trazabilidad en bitácora forense.',
      responsable_ti: 'Administrador del Sistema LIMS',
      estado: 'Resuelto y Validado'
    }
  ],

  sys_permisos_menu: [
    {
      codigo: 'PERM-ROL-ADMIN',
      rol: 'Administrador del Sistema (admin)',
      modulos_habilitados: 'Acceso Total + Bitácora Forense "¿Quién vigila al que vigila?" + Gestión de Sesiones y Usuarios',
      nivel_escritura: 'Lectura / Escritura / Administración de Seguridad',
      restriccion_imparcialidad: 'Auditado en bitácora inmutable SHA-256',
      estado: 'Activo'
    },
    {
      codigo: 'PERM-ROL-DIR',
      rol: 'Director Técnico (director)',
      modulos_habilitados: 'Dirección Técnica, Aprobación de Ensayos, Emisión de Informes, SGC, Mejora, Consultas y Auditoría Operativa',
      nivel_escritura: 'Aprobación Técnica y Firma Digital (Sin permiso de borrar logs de auditoría)',
      restriccion_imparcialidad: 'Cumple segregación de funciones ISO/IEC 17025 Cláusula 4.1 y 8.4',
      estado: 'Activo'
    },
    {
      codigo: 'PERM-ROL-ANA',
      rol: 'Analista de Laboratorio (analista)',
      modulos_habilitados: 'Recepción Ciega, Ensayos (Muestras Anonimizadas), Inventario, Equipos y Temperaturas',
      nivel_escritura: 'Registro de lecturas analíticas y controles de calidad (Sin acceso a datos comerciales del cliente)',
      restriccion_imparcialidad: 'Muestras anonimizadas por código interno para garantizar imparcialidad analítica',
      estado: 'Activo'
    },
    {
      codigo: 'PERM-ROL-OPE',
      rol: 'Operador de Muestreo en Campo (operador)',
      modulos_habilitados: 'Operaciones, Planes de Muestreo, Reportes de Campo, Estaciones y Recepción',
      nivel_escritura: 'Registro de cadena de custodia y parámetros In-Situ',
      restriccion_imparcialidad: 'Sin acceso a modificación de resultados de laboratorio',
      estado: 'Activo'
    }
  ],

  sys_extensiones: [
    {
      codigo: 'EXT-EPA-101',
      dependencia_area: 'Dirección Técnica - Laboratorio de Calidad Ambiental',
      responsable: 'Dr. Álvaro José Martínez',
      extension_telefonica: 'Ext. 2101',
      correo_institucional: 'laboratorio@epacartagena.gov.co',
      ubicacion_sede: 'Sede Manga - Bloque Laboratorio Piso 2',
      horario_atencion: 'Lunes a Viernes 07:30 AM - 05:30 PM',
      estado: 'Activa'
    },
    {
      codigo: 'EXT-EPA-102',
      dependencia_area: 'Ventanilla de Recepción y Custodia de Muestras',
      responsable: 'Área de Recepción de Muestras',
      extension_telefonica: 'Ext. 2104',
      correo_institucional: 'recepcion.lab@epacartagena.gov.co',
      ubicacion_sede: 'Sede Manga - Primer Piso Acceso Técnico',
      horario_atencion: 'Lunes a Viernes 08:00 AM - 03:30 PM (Jornada Continua Recepción)',
      estado: 'Activa'
    },
    {
      codigo: 'EXT-EPA-103',
      dependencia_area: 'Área de Fisicoquímica y Espectrofotometría',
      responsable: 'Ing. María Fernanda Gómez',
      extension_telefonica: 'Ext. 2108',
      correo_institucional: 'fisicoquimica@epacartagena.gov.co',
      ubicacion_sede: 'Sede Manga - Laboratorio Húmedo',
      horario_atencion: 'Lunes a Viernes 07:30 AM - 05:30 PM',
      estado: 'Activa'
    },
    {
      codigo: 'EXT-EPA-104',
      dependencia_area: 'Área de Microbiología e Hidrobiología',
      responsable: 'Biól. Andrés Felipe Morales',
      extension_telefonica: 'Ext. 2112',
      correo_institucional: 'microbiologia@epacartagena.gov.co',
      ubicacion_sede: 'Sede Manga - Área Estéril Bioseguridad Nivel 2',
      horario_atencion: 'Lunes a Sábado (Lectura de Incubaciones)',
      estado: 'Activa'
    }
  ],

  sys_tablas_basicas: [
    {
      codigo: 'CAT-MAT-01',
      catalogo: 'Tipos de Matriz Ambiental',
      valor: 'Agua Superficial / Estuarina / Marina / Residual Doméstica e Industrial / Potable / Sedimento',
      codigo_ideam: 'MAT-HID-2026',
      descripcion: 'Matrices acreditadas bajo alcance ONAC / IDEAM para el distrito de Cartagena de Indias',
      estado: 'Activo'
    },
    {
      codigo: 'CAT-ENV-02',
      catalogo: 'Tipos de Envase y Preservación',
      valor: 'Ámbar Vidrio Borosilicato 1L, Plástico PEAD 1000 mL, Frasco Winkler 300 mL, Bolsa Whirl-Pak Estéril con Tiosulfato',
      codigo_ideam: 'ENV-SM-1060',
      descripcion: 'Especificaciones según Standard Methods 1060 B (Collection and Preservation of Samples)',
      estado: 'Activo'
    },
    {
      codigo: 'CAT-UNI-03',
      catalogo: 'Unidades del Sistema Internacional (SI)',
      valor: 'mg/L, µg/L, UNT (NTU), µS/cm, Unidades de pH, °C, UFC/100 mL, NMP/100 mL, mL/L·h',
      codigo_ideam: 'SI-BIPM-8',
      descripcion: 'Unidades metrológicas estandarizadas para emisión de informes de ensayo',
      estado: 'Activo'
    }
  ],

  sys_dias_festivos: [
    {
      codigo: 'FEST-2026-01',
      fecha: '2026-10-12',
      celebracion: 'Día de la Diversidad Étnica y Cultural (Puente Festivo Nacional)',
      ambito: 'Nacional (Colombia)',
      afecta_tat_habiles: 'Sí (No contabiliza para días hábiles de entrega)',
      guardia_microbiologia: 'Turno de lectura de incubadoras DBO5 y Coliformes asignado',
      estado: 'Activo'
    },
    {
      codigo: 'FEST-2026-02',
      fecha: '2026-11-02',
      celebracion: 'Día de Todos los Santos (Lunes Festivo Ley Emiliani)',
      ambito: 'Nacional (Colombia)',
      afecta_tat_habiles: 'Sí (No contabiliza para días hábiles de entrega)',
      guardia_microbiologia: 'Turno de control de temperaturas activo',
      estado: 'Activo'
    },
    {
      codigo: 'FEST-2026-03',
      fecha: '2026-11-11',
      celebracion: 'Conmemoración de la Independencia Absoluta de Cartagena de Indias',
      ambito: 'Distrital y Nacional (Cartagena D.T. y C.)',
      afecta_tat_habiles: 'Sí (Día Cívico / Festivo Oficial en Cartagena)',
      guardia_microbiologia: 'Contingencia operativa para muestras de vida corta (<24h)',
      estado: 'Activo'
    },
    {
      codigo: 'FEST-2026-04',
      fecha: '2026-12-08',
      celebracion: 'Día de la Inmaculada Concepción',
      ambito: 'Nacional (Colombia)',
      afecta_tat_habiles: 'Sí (No contabiliza para días hábiles de entrega)',
      guardia_microbiologia: 'Turno de guardia programado',
      estado: 'Activo'
    },
    {
      codigo: 'FEST-2026-05',
      fecha: '2026-12-25',
      celebracion: 'Navidad',
      ambito: 'Nacional (Colombia)',
      afecta_tat_habiles: 'Sí (No contabiliza para días hábiles de entrega)',
      guardia_microbiologia: 'Cierre programado de recepción previa',
      estado: 'Activo'
    }
  ],

  sys_mensajes: [
    {
      codigo: 'MSG-2026-001',
      fecha: '2026-10-19 08:15',
      remitente: 'Dr. Álvaro José Martínez (Director Técnico)',
      destinatario: 'Todo el Personal Técnico y de Campo',
      asunto: 'Auditoría de Seguimiento ONAC / IDEAM - Verificación de Cartas de Control y Trazabilidad',
      prioridad: 'Alta',
      mensaje: 'Se recuerda a todos los analistas mantener al día el registro matutino y vespertino de temperaturas de equipos e incubadoras antes de iniciar corridas analíticas.',
      leido: 'Confirmado por 100% del equipo',
      estado: 'Publicado'
    },
    {
      codigo: 'MSG-2026-002',
      fecha: '2026-10-19 09:40',
      remitente: 'Área de Recepción de Muestras',
      destinatario: 'Laboratorio de Microbiología y Fisicoquímica',
      asunto: 'Ingreso de Lote de Muestras Estuarinas - Campaña Ciénaga de la Virgen',
      prioridad: 'Urgente (Parámetros de Vida Corta < 6h)',
      mensaje: 'Ingresaron 6 muestras codificadas (MUE-2026-119 a MUE-2026-124) refrigeradas a 3.9 °C. Priorizar siembra microbiológica y montaje de DBO5.',
      leido: 'En atención en laboratorio',
      estado: 'Activo'
    }
  ]
}

