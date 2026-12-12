// Configuración central de navegación del LIMS (rail lateral, paneles flotantes,
// buscador global Ctrl/⌘ K y migas de pan de la barra superior).

export interface NavItem {
  name: string;
  icon: string;
  path: string;
  description: string;
  badge?: string;
  /** Roles con acceso. Si se omite, el módulo es visible para todos. */
  roles?: string[];
}

export interface NavCategory {
  id: string;
  title: string;
  /** Etiqueta corta mostrada bajo el icono del rail */
  shortTitle: string;
  icon: string;
  description: string;
  items: NavItem[];
}

/** Ancho del rail lateral (usado también por el layout y la barra superior) */
export const SIDEBAR_WIDTH = "5.75rem";

export const HOME_ITEM: NavItem = {
  name: "Dashboard",
  icon: "dashboard",
  path: "/",
  description: "Panel general de indicadores del laboratorio",
};

export const NAV_CATEGORIES: NavCategory[] = [
  {
    id: "sgc",
    title: "Principal & Calidad SGC",
    shortTitle: "Calidad",
    icon: "workspace_premium",
    description: "Sistema de Gestión de Calidad y mejora continua",
    items: [
      { name: "Documentos SGC", icon: "menu_book", path: "/sgc", badge: "17025", description: "Control documental, procedimientos y formatos ISO/IEC 17025" },
      { name: "Mejora Continua", icon: "trending_up", path: "/mejora-continua", description: "Acciones correctivas, riesgos y oportunidades de mejora" },
    ],
  },
  {
    id: "comercial",
    title: "Comercial & Clientes",
    shortTitle: "Comercial",
    icon: "storefront",
    description: "Relación con clientes, ofertas y solicitudes de servicio",
    items: [
      { name: "Clientes y Admin. Clientes", icon: "domain", path: "/clientes", description: "Directorio de clientes, contactos y contratos" },
      { name: "Cotizaciones", icon: "request_quote", path: "/cotizaciones", badge: "7.1", description: "Elaboración y revisión de ofertas de servicio" },
      { name: "Solicitudes / Radicados", icon: "assignment", path: "/solicitudes", description: "Radicación y seguimiento de solicitudes de monitoreo" },
      { name: "Ensayos y Paquetes Ambientales", icon: "category", path: "/paquetes-ensayos", badge: "7.1", description: "Configuración de combos analíticos y tarifario oficial de ensayos" },
    ],
  },
  {
    id: "operaciones",
    title: "Operaciones & Recepción",
    shortTitle: "Operación",
    icon: "water_drop",
    description: "Muestreo en campo, estaciones y recepción de muestras",
    items: [
      { name: "Operaciones y Monitoreo", icon: "science", path: "/monitoreos", description: "Planificación y ejecución de jornadas de muestreo" },
      { name: "Estaciones GIS", icon: "explore", path: "/estaciones", description: "Mapa georreferenciado de estaciones de monitoreo" },
      { name: "Recepción y Subcontratación", icon: "move_to_inbox", path: "/recepcion", description: "Ingreso, verificación y custodia de muestras" },
    ],
  },
  {
    id: "laboratorio",
    title: "Lab. Fisicoquímica & Dir. Técnica",
    shortTitle: "Lab.\nFisicoquímica",
    icon: "biotech",
    description: "Ejecución analítica fisicoquímica, métodos y validación",
    items: [
      { name: "Asignación de Ensayos, Reporte e Incertidumbre", icon: "biotech", path: "/ensayos", description: "Captura de resultados analíticos por parámetro" },
      { name: "Parámetros, Normas y Trazabilidad", icon: "tune", path: "/gestion-ensayos", description: "Métodos, parámetros, límites y normativa aplicable" },
      { name: "Validación de Métodos (Agente 17025)", icon: "neurology", path: "/validacion-metodos", badge: "7.2.2", description: "Agente guiado de validación/confirmación, estadística, cartas de control e informe oficial", roles: ["admin", "director"] },
    ],
  },
  {
    id: "microbiologia",
    title: "Microbiología",
    shortTitle: "Microbiología",
    icon: "microbiology",
    description: "Contador de Colonias UFC/100 mL por filtración en membrana",
    items: [
      {
        name: "Contador de Colonias UFC",
        icon: "microbiology",
        path: "/microbiologia",
        badge: "SM 9222",
        description:
          "m-ColiBlue24® bajo Standard Methods (APHA) SM 9222 J y m-FC bajo Standard Methods (APHA) SM 9222 D",
      },
    ],
  },
  {
    id: "aprobacion-informes",
    title: "Aprobación de Informes",
    shortTitle: "Aprobación\nde Informes",
    icon: "fact_check",
    description: "Validación técnica, aprobación y emisión de informes oficiales a clientes",
    items: [
      { name: "Revisión de Resultados", icon: "fact_check", path: "/revision", description: "Validación técnica y aprobación de ensayos" },
      { name: "Informes de Resultados a Clientes", icon: "assessment", path: "/reportes", description: "Emisión de informes oficiales para el cliente" },
    ],
  },
  {
    id: "recursos",
    title: "Recursos, Flota & Personal",
    shortTitle: "Recursos",
    icon: "precision_manufacturing",
    description: "Equipos, insumos, flota y talento humano",
    items: [
      { name: "Equipos y Calibración", icon: "settings_input_component", path: "/calibracion", description: "Hoja de vida, calibración y mantenimiento de equipos" },
      { name: "Inventario y Controlados", icon: "inventory_2", path: "/inventario", description: "Reactivos, insumos, Kardex y sustancias controladas" },
      { name: "Vehículos", icon: "local_shipping", path: "/vehiculos", description: "Flota de muestreo, bitácoras y mantenimientos" },
      { name: "Personal RRHH 17025", icon: "badge", path: "/personal", badge: "6.2", description: "Competencia, formación y autorización del personal" },
    ],
  },
  {
    id: "administrativa",
    title: "Administrativa & Consultas",
    shortTitle: "Gestión",
    icon: "query_stats",
    description: "Gestión financiera, consultas e indicadores",
    items: [
      { name: "Gestión Administrativa", icon: "receipt_long", path: "/administrativa", description: "Facturación, órdenes y gestión financiera" },
      { name: "Consultas y Estadísticas", icon: "analytics", path: "/consultas", badge: "TAT", description: "Indicadores, tiempos de respuesta y reportes" },
    ],
  },
  {
    id: "seguridad",
    title: "Administración & Seguridad",
    shortTitle: "Sistema",
    icon: "admin_panel_settings",
    description: "Usuarios, seguridad y control del sistema",
    items: [
      { name: "Administración del Sistema", icon: "dns", path: "/administracion", description: "Parámetros maestros y catálogos del sistema" },
      { name: "Usuarios", icon: "group", path: "/usuarios", description: "Cuentas, roles y autorizaciones de acceso" },
      { name: "Auditoría Forense", icon: "verified_user", path: "/auditoria", description: "Trazabilidad inmutable, decisiones y sesiones", roles: ["admin", "director"] },
      { name: "Configuración y Marca Blanca", icon: "settings", path: "/configuracion", badge: "Solo ADMIN", description: "Marca blanca, logos, colores, fuentes y auditoría crítica", roles: ["admin"] },
    ],
  },
];

export function isPathActive(pathname: string, path: string): boolean {
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(path + "/");
}

export function filterNavByRole(categories: NavCategory[], role?: string): NavCategory[] {
  const r = (role || "").toLowerCase();
  return categories
    .map((cat) => ({ ...cat, items: cat.items.filter((i) => !i.roles || i.roles.includes(r)) }))
    .filter((cat) => cat.items.length > 0);
}

export function findNavLocation(pathname: string): { item: NavItem; category: NavCategory | null } | null {
  if (pathname === "/") return { item: HOME_ITEM, category: null };
  let best: { item: NavItem; category: NavCategory } | null = null;
  for (const category of NAV_CATEGORIES) {
    for (const item of category.items) {
      if (isPathActive(pathname, item.path) && (!best || item.path.length > best.item.path.length)) {
        best = { item, category };
      }
    }
  }
  return best;
}

export const RECENT_NAV_KEY = "lims_nav_recientes";
export const OPEN_PALETTE_EVENT = "lims:open-palette";

export type NavEntryKind = "modulo" | "pestaña" | "seccion";

export interface NavSearchEntry {
  id: string;
  name: string;
  icon: string;
  path: string;
  description: string;
  categoryTitle: string;
  parentModuleName?: string;
  kind: NavEntryKind;
  badge?: string;
  roles?: string[];
  keywords: string[];
}

export const NAV_SEARCH_ENTRIES: NavSearchEntry[] = [
  // --- INICIO ---
  {
    id: "dash-home",
    name: "Dashboard General",
    icon: "dashboard",
    path: "/",
    categoryTitle: "Inicio",
    kind: "modulo",
    description: "Panel general de indicadores, métricas operativas y estado del laboratorio",
    keywords: ["inicio", "dashboard", "panel", "metricas", "indicadores", "resumen", "kpis"],
  },

  // --- SGC & CALIDAD ---
  {
    id: "sgc-main",
    name: "Documentos SGC",
    icon: "menu_book",
    path: "/sgc",
    categoryTitle: "Principal & Calidad SGC",
    kind: "modulo",
    badge: "17025",
    description: "Control documental, manual de calidad, procedimientos y formatos ISO/IEC 17025",
    keywords: ["sgc", "calidad", "documentos", "archivos", "manual", "procedimientos", "poe", "formatos", "iso 17025", "norma", "onac", "ideam"],
  },
  {
    id: "sgc-tab-doc",
    name: "Documentos Maestros SGC (Archivos y POEs)",
    icon: "article",
    path: "/sgc?tab=documentos",
    categoryTitle: "Principal & Calidad SGC",
    parentModuleName: "Documentos SGC",
    kind: "pestaña",
    badge: "8.2",
    description: "Listado maestro de procedimientos normalizados (POE), instructivos y formatos vigentes",
    keywords: ["archivos", "documentos", "poe", "manual de calidad", "instructivos", "formatos", "versiones", "vigentes", "sgc"],
  },
  {
    id: "sgc-tab-anexos",
    name: "Anexos Técnicos y Certificados ONAC/IDEAM",
    icon: "attachment",
    path: "/sgc?tab=anexos",
    categoryTitle: "Principal & Calidad SGC",
    parentModuleName: "Documentos SGC",
    kind: "pestaña",
    badge: "Archivos",
    description: "Certificados de acreditación ONAC/IDEAM, resoluciones, tablas Standard Methods y guías técnicas adjuntas",
    keywords: ["anexos", "archivos", "certificados onac", "certificados ideam", "acreditacion", "standard methods", "guias tecnicas", "resoluciones", "archivos adjuntos"],
  },
  {
    id: "sgc-tab-mapa",
    name: "Mapa de Procesos LIMS (ISO 17025)",
    icon: "account_tree",
    path: "/sgc?tab=mapa_procesos",
    categoryTitle: "Principal & Calidad SGC",
    parentModuleName: "Documentos SGC",
    kind: "pestaña",
    description: "Estructura interactiva de macroprocesos estratégicos, misionales, de apoyo y evaluación",
    keywords: ["mapa de procesos", "procesos", "flujo", "interaccion", "macroprocesos", "misionales", "apoyo", "estrategicos", "sgc"],
  },
  {
    id: "sgc-tab-bovedas",
    name: "Bóveda Digital de Archivos y Evidencias",
    icon: "folder_zip",
    path: "/sgc?tab=bovedas",
    categoryTitle: "Principal & Calidad SGC",
    parentModuleName: "Documentos SGC",
    kind: "pestaña",
    badge: "Bóvedas",
    description: "Almacenamiento seguro por categorías: Calibración, Ensayos, Muestreo y Auditoría",
    keywords: ["bovedas", "boveda digital", "archivos", "evidencias", "carpetas", "repositorio", "documentos seguros", "almacenamiento"],
  },
  {
    id: "sgc-tab-cargue",
    name: "Cargue y Registro de Nuevos Documentos SGC",
    icon: "upload_file",
    path: "/sgc?tab=cargue",
    categoryTitle: "Principal & Calidad SGC",
    parentModuleName: "Documentos SGC",
    kind: "pestaña",
    description: "Formulario para subir y registrar nuevos documentos, manuales, POEs o versiones en el SGC",
    keywords: ["cargue", "subir archivo", "registro documento", "nuevo poe", "nuevo documento", "versionamiento", "archivos"],
  },
  {
    id: "mejora-continua",
    name: "Mejora Continua y Riesgos",
    icon: "trending_up",
    path: "/mejora-continua",
    categoryTitle: "Principal & Calidad SGC",
    kind: "modulo",
    badge: "8.5 / 8.6",
    description: "Gestión de acciones correctivas, PACA, causa raíz, matriz de riesgos y oportunidades",
    keywords: ["mejora continua", "acciones correctivas", "riesgos", "no conformidades", "paca", "oportunidades", "causa raiz", "acciones preventivas"],
  },

  // --- COMERCIAL & CLIENTES ---
  {
    id: "clientes-main",
    name: "Clientes y Directorio Comercial",
    icon: "domain",
    path: "/clientes",
    categoryTitle: "Comercial & Clientes",
    kind: "modulo",
    description: "Directorio de empresas clientes, contactos, NIT, sedes y contratos de servicio",
    keywords: ["clientes", "empresas", "contactos", "nit", "directorio comercial", "contratos", "sedes", "razon social"],
  },
  {
    id: "cotizaciones-main",
    name: "Cotizaciones y Ofertas de Servicio",
    icon: "request_quote",
    path: "/cotizaciones",
    categoryTitle: "Comercial & Clientes",
    kind: "modulo",
    badge: "7.1",
    description: "Elaboración de ofertas comerciales, revisión de solicitudes, tarifas analíticas y presupuestos",
    keywords: ["cotizaciones", "ofertas", "precios", "tarifario", "presupuestos", "propuestas", "costos ensayos", "comercial"],
  },
  {
    id: "solicitudes-main",
    name: "Solicitudes y Radicados de Servicio",
    icon: "assignment",
    path: "/solicitudes",
    categoryTitle: "Comercial & Clientes",
    kind: "modulo",
    description: "Recepción, radicación y seguimiento a solicitudes de monitoreo y órdenes de ensayo",
    keywords: ["solicitudes", "radicados", "ordenes de servicio", "admision", "pedidos", "seguimiento", "orden de trabajo"],
  },
  {
    id: "paquetes-ensayos-main",
    name: "Ensayos y Paquetes Ambientales",
    icon: "category",
    path: "/paquetes-ensayos",
    categoryTitle: "Comercial & Clientes",
    kind: "modulo",
    badge: "7.1",
    description: "Configuración de paquetes analíticos de muestras y tarifario oficial EPA de ensayos individuales",
    keywords: ["paquetes", "paquetes ambientales", "paquetes de muestras", "ensayos", "tarifario", "precios", "valor ensayos", "costos", "resolucion 0631", "resolucion 2115", "resolucion 0883", "tarifas", "comercial"],
  },
  {
    id: "paquetes-tab-combos",
    name: "Paquetes Ambientales de Muestras (Combos)",
    icon: "layers",
    path: "/paquetes-ensayos?tab=paquetes",
    categoryTitle: "Comercial & Clientes",
    parentModuleName: "Ensayos y Paquetes Ambientales",
    kind: "pestaña",
    badge: "Paquetes",
    description: "Catálogo y creación de paquetes integrados: Vertimientos Res. 0631, Marino Res. 0883, Agua Potable IRCA Res. 2115",
    keywords: ["paquetes ambientales", "combos de muestras", "paquetes de analisis", "paquetes de ensayo", "vertimientos", "irca", "marino", "costos paquetes"],
  },
  {
    id: "paquetes-tab-tarifario",
    name: "Tarifario Oficial de Ensayos Individuales EPA",
    icon: "payments",
    path: "/paquetes-ensayos?tab=tarifario",
    categoryTitle: "Comercial & Clientes",
    parentModuleName: "Ensayos y Paquetes Ambientales",
    kind: "pestaña",
    badge: "Tarifario",
    description: "Fijación y modificación oficial de precios por ensayo individual: pH, DBO5, DQO, SST, Grasas, Coliformes y Metales",
    keywords: ["tarifario", "precios de ensayos", "valor ensayo", "precio individual", "ph", "dbo5", "dqo", "sst", "grasas", "metales", "costo unitario", "modificar precio"],
  },

  // --- OPERACIONES, ESTACIONES & RECEPCIÓN ---
  {
    id: "monitoreos-main",
    name: "Operaciones y Monitoreo en Campo",
    icon: "science",
    path: "/monitoreos",
    categoryTitle: "Operaciones & Recepción",
    kind: "modulo",
    description: "Programación de jornadas de muestreo, campañas de campo y asignación de brigadas",
    keywords: ["monitoreos", "operaciones", "jornadas de campo", "muestreo", "campañas", "salidas de campo", "brigadas", "toma de muestras"],
  },
  {
    id: "estaciones-main",
    name: "Estaciones GIS y Monitoreo Ambiental",
    icon: "explore",
    path: "/estaciones",
    categoryTitle: "Operaciones & Recepción",
    kind: "modulo",
    badge: "GIS / Mapa",
    description: "Mapa georreferenciado interactivo de estaciones de monitoreo, coordenadas GPS y tipos de matriz",
    keywords: ["estaciones", "estaciones de monitoreo", "gis", "mapa", "georreferenciacion", "coordenadas", "gps", "latitud", "longitud", "puntos de muestreo", "cuerpos de agua", "matrices"],
  },
  {
    id: "recepcion-main",
    name: "Recepción de Muestras y Custodia",
    icon: "move_to_inbox",
    path: "/recepcion",
    categoryTitle: "Operaciones & Recepción",
    kind: "modulo",
    badge: "7.4",
    description: "Ingreso formal de muestras, verificación de preservación, temperatura y cadena de custodia",
    keywords: ["recepcion", "muestras", "cadena de custodia", "ingreso muestras", "rotulacion", "preservacion", "temperatura recepcion"],
  },
  {
    id: "recepcion-tab-indiv",
    name: "Recepción Individual de Muestras",
    icon: "input",
    path: "/recepcion?tab=individual",
    categoryTitle: "Operaciones & Recepción",
    parentModuleName: "Recepción de Muestras",
    kind: "pestaña",
    description: "Registro ítem por ítem con verificación de alícuotas, parámetros solicitados y estado físico",
    keywords: ["recepcion individual", "muestra individual", "alicuota", "rotulo", "ingreso muestra", "verificacion fisica", "muestras"],
  },
  {
    id: "recepcion-tab-lotes",
    name: "Recepción Masiva por Lotes",
    icon: "dynamic_feed",
    path: "/recepcion?tab=lotes",
    categoryTitle: "Operaciones & Recepción",
    parentModuleName: "Recepción de Muestras",
    kind: "pestaña",
    description: "Ingreso masivo de remesas de muestras con códigos consecutivos para campañas grandes",
    keywords: ["recepcion lotes", "lotes", "ingreso masivo", "remesas", "muestreo masivo", "codigos consecutivos", "muestras"],
  },
  {
    id: "recepcion-tab-historial",
    name: "Historial de Custodia e Ingresos",
    icon: "history",
    path: "/recepcion?tab=historial",
    categoryTitle: "Operaciones & Recepción",
    parentModuleName: "Recepción de Muestras",
    kind: "pestaña",
    description: "Trazabilidad completa de muestras recibidas, fechas de ingreso, estados y actas de custodia",
    keywords: ["historial", "trazabilidad custodia", "muestras recibidas", "actas custodia", "registro ingresos", "muestras"],
  },
  {
    id: "recepcion-tab-subcon",
    name: "Muestras Subcontratadas a Terceros",
    icon: "share_location",
    path: "/recepcion?tab=subcontratacion",
    categoryTitle: "Operaciones & Recepción",
    parentModuleName: "Recepción de Muestras",
    kind: "pestaña",
    badge: "ISO 7.0",
    description: "Control de muestras enviadas a laboratorios externos acreditados para ensayos especiales",
    keywords: ["subcontratacion", "laboratorios externos", "terceros", "muestras subcontratadas", "remisiones externas", "ensayos subcontratados"],
  },

  // --- LAB. FISICOQUÍMICA & DIRECCIÓN TÉCNICA ---
  {
    id: "ensayos-main",
    name: "Asignación de Ensayos, Reporte e Incertidumbre",
    icon: "biotech",
    path: "/ensayos",
    categoryTitle: "Lab. Fisicoquímica & Dir. Técnica",
    kind: "modulo",
    badge: "Resultados",
    description: "Captura de resultados analíticos por parámetro, valores de lectura, curvas, blancos y duplicados",
    keywords: ["asignacion de ensayos", "reporte", "incertidumbre", "resultados", "ensayos", "captura de resultados", "analiticos", "valores", "lecturas", "parametros", "blancos", "duplicados", "analisis", "analistas"],
  },
  {
    id: "revision-main",
    name: "Revisión y Aprobación Técnica de Resultados",
    icon: "fact_check",
    path: "/revision",
    categoryTitle: "Aprobación de Informes",
    kind: "modulo",
    badge: "7.7 / 7.8",
    description: "Validación de control de calidad analítico, duplicados, veredictos técnicos y pase a reporte",
    keywords: ["revision resultados", "validacion tecnica", "aprobacion", "aprobacion de informes", "director tecnico", "veredictos", "control calidad", "qc", "resultados"],
  },
  {
    id: "gestion-ensayos-main",
    name: "Parámetros, Normas y Trazabilidad",
    icon: "tune",
    path: "/gestion-ensayos",
    categoryTitle: "Lab. Fisicoquímica & Dir. Técnica",
    kind: "modulo",
    description: "Configuración de métodos normalizados (Standard Methods), límites de cuantificación (LDC/LMC) y unidades",
    keywords: ["parametros", "normas", "trazabilidad", "gestion ensayos", "metodos", "limites", "ldc", "lmc", "standard methods", "normativa", "unidades de medida"],
  },
  {
    id: "validacion-metodos-main",
    name: "Validación de Métodos Analíticos (Agente 17025)",
    icon: "neurology",
    path: "/validacion-metodos",
    categoryTitle: "Lab. Fisicoquímica & Dir. Técnica",
    kind: "modulo",
    badge: "7.2.2",
    roles: ["admin", "director"],
    description: "Agente paso a paso para validación/confirmación (IDEAM SLC-I038 v4, Standard Methods, US EPA, Youden-Steiner, Shewhart, Incertidumbre e Informe M-S-LC-F066)",
    keywords: ["validacion", "validacion de metodos", "confirmacion", "verificacion", "slc-i038", "m-s-lc-f060", "m-s-lc-f061", "m-s-lc-f066", "ldi", "ldm", "mdl", "lcm", "loq", "linealidad", "youden", "robustez", "selectividad", "shewhart", "cartas de control", "incertidumbre", "eurachem", "standard methods", "epa", "director tecnico"],
  },
  {
    id: "reportes-main",
    name: "Informes de Resultados a Clientes",
    icon: "assessment",
    path: "/reportes",
    categoryTitle: "Aprobación de Informes",
    kind: "modulo",
    badge: "Reportes",
    description: "Generación y emisión de informes de ensayo oficiales con normatividad y firma autorizada",
    keywords: ["reportes", "informes", "informe de ensayo", "informes de resultados a clientes", "aprobacion de informes", "certificados de resultados", "entrega cliente", "pdf oficial", "emision"],
  },
  {
    id: "reportes-tab-generador",
    name: "Generador de Informes Oficiales (Res. 2115 / IRCA)",
    icon: "print",
    path: "/reportes?tab=generador",
    categoryTitle: "Aprobación de Informes",
    parentModuleName: "Informes de Resultados a Clientes",
    kind: "pestaña",
    badge: "Res. 2115",
    description: "Plantillas oficiales ISO/IEC 17025 para Agua Potable (IRCA), vertimientos e impresión de informes",
    keywords: ["generador reportes", "informes oficiales", "res 2115", "irca", "agua potable", "impresion", "descarga pdf", "reportes"],
  },
  {
    id: "reportes-tab-normas",
    name: "Normas de Comparación y Límites Permisibles",
    icon: "rule",
    path: "/reportes?tab=normas",
    categoryTitle: "Aprobación de Informes",
    parentModuleName: "Informes de Resultados a Clientes",
    kind: "pestaña",
    description: "Resolución 0631 de 2015, vertimientos, agua superficial y criterios de cumplimiento normativo",
    keywords: ["normas", "resolucion 0631", "limites maximos permisibles", "vertimientos", "comparacion", "criterios ambientales", "reportes"],
  },

  // --- MICROBIOLOGÍA ---
  {
    id: "microbiologia-main",
    name: "Contador de Colonias UFC",
    icon: "microbiology",
    path: "/microbiologia",
    categoryTitle: "Microbiología",
    kind: "modulo",
    badge: "SM 9222",
    description: "Conteo automatizado y revisión humana ISO/IEC 17025 de filtros 47 mm: m-ColiBlue24® (Standard Methods (APHA) SM 9222 J) y m-FC (Standard Methods (APHA) SM 9222 D)",
    keywords: ["microbiologia", "contador de colonias", "ufc", "colonycount", "m-coliblue24", "m-fc", "sm 9222", "sm 9222 j", "sm 9222 d", "apha", "standard methods", "escherichia coli", "e. coli", "coliformes totales", "coliformes fecales", "filtracion por membrana", "a-mic"],
  },

  // --- RECURSOS, FLOTA & PERSONAL ---
  {
    id: "calibracion-main",
    name: "Equipos y Calibración",
    icon: "settings_input_component",
    path: "/calibracion",
    categoryTitle: "Recursos, Flota & Personal",
    kind: "modulo",
    badge: "6.4 / 6.5",
    description: "Hojas de vida de equipos, certificados de calibración, patrones, mantenimiento y proveedores",
    keywords: ["equipos", "calibracion", "hojas de vida equipos", "mantenimiento", "patrones", "trazabilidad metrologica", "matrix", "recursos"],
  },
  {
    id: "calibracion-tab-equipos",
    name: "Inventario de Equipos y Hoja de Vida",
    icon: "developer_board",
    path: "/calibracion?tab=equipos",
    categoryTitle: "Recursos, Flota & Personal",
    parentModuleName: "Equipos y Calibración",
    kind: "pestaña",
    description: "Registro de equipos analíticos, marca, modelo, código interno, estado calibrado y fotos",
    keywords: ["equipos", "hoja de vida equipos", "codigo equipo", "marca", "modelo", "equipo matrix", "estado calibracion", "calibrado", "vencido"],
  },
  {
    id: "calibracion-tab-proveedores",
    name: "Proveedores de Equipos y Calibración",
    icon: "local_shipping",
    path: "/calibracion?tab=proveedores",
    categoryTitle: "Recursos, Flota & Personal",
    parentModuleName: "Equipos y Calibración",
    kind: "pestaña",
    badge: "Proveedores",
    description: "Directorio de proveedores de calibración y compras, NIT, contactos, teléfonos y emails de cotización",
    keywords: ["proveedores", "proveedores equipos y calibracion", "compras", "calibradores", "nit", "contacto", "telefono", "email proveedores", "cotizacion calibracion"],
  },
  {
    id: "calibracion-tab-servicios",
    name: "Servicios y Mantenimientos de Equipos",
    icon: "build",
    path: "/calibracion?tab=servicios",
    categoryTitle: "Recursos, Flota & Personal",
    parentModuleName: "Equipos y Calibración",
    kind: "pestaña",
    description: "Bitácora de mantenimientos preventivos, correctivos, calibraciones ejecutadas y certificados PDF",
    keywords: ["servicios", "mantenimientos", "intervenciones", "calibraciones realizadas", "certificados calibracion", "hojas de servicio"],
  },
  {
    id: "calibracion-tab-temperaturas",
    name: "Control de Temperaturas y Termohigrómetros",
    icon: "thermostat",
    path: "/calibracion?tab=temperaturas",
    categoryTitle: "Recursos, Flota & Personal",
    parentModuleName: "Equipos y Calibración",
    kind: "pestaña",
    description: "Monitoreo de cadena de frío, neveras, incubadoras y condiciones ambientales del laboratorio",
    keywords: ["temperaturas", "termohigrometros", "humedad", "cadena de frio", "neveras", "incubadoras", "condiciones ambientales", "registro temperatura"],
  },
  {
    id: "inventario-main",
    name: "Inventario de Reactivos, Patrones y Controlados",
    icon: "inventory_2",
    path: "/inventario",
    categoryTitle: "Recursos, Flota & Personal",
    kind: "modulo",
    badge: "6.4",
    description: "Control de stock, Kardex, reactivos químicos, patrones analíticos y sustancias controladas (SICOQ)",
    keywords: ["inventario", "reactivos", "patrones", "sustancias controladas", "kardex", "stock", "vidrieria", "estupefacientes", "quimicos", "lotes reactivos"],
  },
  {
    id: "vehiculos-main",
    name: "Flota de Vehículos de Muestreo y Logística",
    icon: "local_shipping",
    path: "/vehiculos",
    categoryTitle: "Recursos, Flota & Personal",
    kind: "modulo",
    description: "Gestión de vehículos del laboratorio, kilometraje, SOAT, revisión técnico-mecánica y bitácoras",
    keywords: ["vehiculos", "flota", "camionetas", "soat", "tecnomecanica", "kilometraje", "combustible", "muestreo logistica", "transporte"],
  },
  {
    id: "personal-main",
    name: "Personal RRHH 17025 y Analistas",
    icon: "badge",
    path: "/personal",
    categoryTitle: "Recursos, Flota & Personal",
    kind: "modulo",
    badge: "6.2",
    description: "Competencia, formación, perfiles técnicos y autorización del personal analista según ISO 17025",
    keywords: ["personal", "analistas", "rrhh", "talento humano", "expedientes", "competencias", "autorizaciones", "muestreadores", "quimicos", "tecnicos"],
  },
  {
    id: "personal-tab-expedientes",
    name: "Expedientes y Analistas del Laboratorio",
    icon: "folder_shared",
    path: "/personal?tab=expedientes",
    categoryTitle: "Recursos, Flota & Personal",
    parentModuleName: "Personal RRHH 17025",
    kind: "pestaña",
    badge: "Analistas",
    description: "Directorio de analistas, químicos y muestreadores con acceso a expedientes individuales",
    keywords: ["analistas", "expedientes", "hoja de vida analista", "directorio analistas", "cargos analiticos", "personal laboratorio"],
  },
  {
    id: "personal-tab-ficha",
    name: "Ficha Técnica de Personal (10 Secciones ISO 17025)",
    icon: "badge",
    path: "/personal?tab=ficha_10_secciones",
    categoryTitle: "Recursos, Flota & Personal",
    parentModuleName: "Personal RRHH 17025",
    kind: "pestaña",
    badge: "ISO 6.2",
    description: "Educación, experiencia, imparcialidad, supervisión, autorización de ensayos y perfiles analíticos",
    keywords: ["ficha 10 secciones", "analistas", "perfil analista", "educacion", "experiencia", "imparcialidad", "autorizacion ensayos", "competencias"],
  },
  {
    id: "personal-tab-capacitaciones",
    name: "Capacitaciones, Cursos y Competencias",
    icon: "school",
    path: "/personal?tab=capacitaciones",
    categoryTitle: "Recursos, Flota & Personal",
    parentModuleName: "Personal RRHH 17025",
    kind: "pestaña",
    description: "Plan de formación técnica, inducción, cursos de actualización y evaluación de eficacia",
    keywords: ["capacitaciones", "cursos", "entrenamiento", "formacion", "evaluacion eficacia", "induccion", "analistas competencias"],
  },
  {
    id: "personal-tab-externo",
    name: "Personal Externo y Contratistas",
    icon: "engineering",
    path: "/personal?tab=externo",
    categoryTitle: "Recursos, Flota & Personal",
    parentModuleName: "Personal RRHH 17025",
    kind: "pestaña",
    description: "Registro de asesores externos, auditores, muestreadores temporales y compromisos de confidencialidad",
    keywords: ["personal externo", "contratistas", "asesores", "auditores externos", "confidencialidad", "muestreadores externos"],
  },
  {
    id: "personal-tab-docs",
    name: "Documentos, Exámenes y Vencimientos de Personal",
    icon: "notification_important",
    path: "/personal?tab=cumpleanos_docs",
    categoryTitle: "Recursos, Flota & Personal",
    parentModuleName: "Personal RRHH 17025",
    kind: "pestaña",
    description: "Alertas de vencimiento de carnets, exámenes médicos ocupacionales, certificados y cumpleaños",
    keywords: ["documentos personal", "examenes medicos", "vencimientos", "certificados analistas", "alertas personal", "cumpleaños"],
  },

  // --- ADMINISTRATIVA & CONSULTAS ---
  {
    id: "admin-main",
    name: "Gestión Administrativa y Financiera",
    icon: "receipt_long",
    path: "/administrativa",
    categoryTitle: "Administrativa & Consultas",
    kind: "modulo",
    description: "Facturación de servicios, órdenes de cobro, costos analíticos y gestión financiera",
    keywords: ["administrativa", "facturacion", "ordenes de pago", "cartera", "costos", "finanzas", "administracion"],
  },
  {
    id: "consultas-main",
    name: "Consultas Estadísticas, Reportes y TAT",
    icon: "analytics",
    path: "/consultas",
    categoryTitle: "Administrativa & Consultas",
    kind: "modulo",
    badge: "TAT / KPIs",
    description: "Tiempos de respuesta (Turnaround Time), productividad de analistas, volumen de muestras y métricas",
    keywords: ["consultas", "estadisticas", "tat", "tiempos de respuesta", "productividad analistas", "volumen muestras", "kpis", "reportes estadisticos"],
  },

  // --- ADMINISTRACIÓN & SEGURIDAD ---
  {
    id: "usuarios-main",
    name: "Usuarios, Cuentas y Roles de Acceso",
    icon: "group",
    path: "/usuarios",
    categoryTitle: "Administración & Seguridad",
    kind: "modulo",
    badge: "Usuarios",
    description: "Administración de usuarios, roles (Admin, Director, Coordinador, Operador), avatars y permisos",
    keywords: ["usuarios", "cuentas", "roles", "permisos", "claves", "analistas usuarios", "operador", "coordinador", "director", "admin"],
  },
  {
    id: "auditoria-main",
    name: "Auditoría Forense e Inmutabilidad",
    icon: "verified_user",
    path: "/auditoria",
    categoryTitle: "Administración & Seguridad",
    kind: "modulo",
    badge: "Auditoría",
    roles: ["admin", "director"],
    description: "Trazabilidad inmutable de veredictos, autorizaciones, movimientos de custodia y sesiones",
    keywords: ["auditoria", "auditoria forense", "trazabilidad inmutable", "log de auditoria", "sin repudio", "onac", "ideam"],
  },
  {
    id: "auditoria-tab-decisiones",
    name: "Decisiones de Dirección (¿Quién vigila al que vigila?)",
    icon: "gavel",
    path: "/auditoria?tab=decisiones",
    categoryTitle: "Administración & Seguridad",
    parentModuleName: "Auditoría Forense",
    kind: "pestaña",
    badge: "Solo ADMIN",
    roles: ["admin"],
    description: "Monitoreo exclusivo e inmutable de todas las aprobaciones y rechazos emitidos por el rol de Director",
    keywords: ["decisiones direccion", "quien vigila al que vigila", "aprobaciones director", "rechazos director", "director veredictos", "imparcialidad 17025", "auditoria direccion"],
  },
  {
    id: "auditoria-tab-aprobaciones",
    name: "Aprobaciones y Veredictos de Ensayos",
    icon: "task_alt",
    path: "/auditoria?tab=aprobaciones",
    categoryTitle: "Administración & Seguridad",
    parentModuleName: "Auditoría Forense",
    kind: "pestaña",
    roles: ["admin", "director"],
    description: "Registro de firmas, validaciones analíticas y dictámenes técnicos aprobados",
    keywords: ["aprobaciones ensayos", "veredictos", "dictamenes", "firmas tecnicas", "auditoria aprobaciones"],
  },
  {
    id: "auditoria-tab-movimientos",
    name: "Movimientos de Custodia y Muestras",
    icon: "swap_horiz",
    path: "/auditoria?tab=movimientos",
    categoryTitle: "Administración & Seguridad",
    parentModuleName: "Auditoría Forense",
    kind: "pestaña",
    roles: ["admin", "director"],
    description: "Bitácora inmutable de traslados físicos de muestras entre áreas, neveras y analistas",
    keywords: ["movimientos custodia", "cambios de estado muestra", "traslados de muestras", "trazabilidad fisica"],
  },
  {
    id: "auditoria-tab-eliminaciones",
    name: "Registro de Eliminaciones y Bajas",
    icon: "delete_forever",
    path: "/auditoria?tab=eliminaciones",
    categoryTitle: "Administración & Seguridad",
    parentModuleName: "Auditoría Forense",
    kind: "pestaña",
    roles: ["admin", "director"],
    description: "Histórico de borrados con usuario responsable, fecha exacta y justificación obligatoria",
    keywords: ["eliminaciones", "borrados", "bajas de registros", "tablas afectadas", "justificaciones borrado"],
  },
  {
    id: "auditoria-tab-sesiones",
    name: "Bitácora de Sesiones (Ingresos, Salidas y Horas de Uso)",
    icon: "history_toggle_off",
    path: "/auditoria?tab=sesiones",
    categoryTitle: "Administración & Seguridad",
    parentModuleName: "Auditoría Forense",
    kind: "pestaña",
    badge: "Sesiones",
    roles: ["admin", "director"],
    description: "Control de auditoría de inicios de sesión, duración de conexión, fecha, hora y rol de usuario",
    keywords: ["sesiones", "bitacora de sesiones", "ingresos y salidas", "inicios de sesion", "tiempo de uso", "horas de conexion", "duracion sesion", "auditorias onac"],
  },
  {
    id: "auditoria-tab-seguridad",
    name: "Eventos de Seguridad y Accesos",
    icon: "security",
    path: "/auditoria?tab=seguridad",
    categoryTitle: "Administración & Seguridad",
    parentModuleName: "Auditoría Forense",
    kind: "pestaña",
    roles: ["admin", "director"],
    description: "Intentos de acceso, eventos críticos de autenticación y cambios de nivel de privilegio",
    keywords: ["seguridad", "accesos fallidos", "bloqueos", "privilegios", "alertas de seguridad"],
  },
  {
    id: "administracion-main",
    name: "Administración del Sistema y Catálogos Maestros",
    icon: "dns",
    path: "/administracion",
    categoryTitle: "Administración & Seguridad",
    kind: "modulo",
    description: "Parámetros maestros, matrices de ensayo, tablas de referencia y catálogos globales",
    keywords: ["administracion del sistema", "parametros maestros", "matrices", "catalogos", "tablas maestras", "configuracion general"],
  },
  {
    id: "configuracion-main",
    name: "Configuración de la Plataforma y Marca Blanca",
    icon: "settings",
    path: "/configuracion",
    categoryTitle: "Administración & Seguridad",
    kind: "modulo",
    badge: "Solo ADMIN",
    roles: ["admin"],
    description: "Identidad corporativa Marca Blanca (logos, colores, fuentes, fondos) y auditoría crítica",
    keywords: ["configuracion", "marca blanca", "white label", "preferencias", "ajustes", "logo laboratorio", "colores", "fuentes", "tipografia", "fondo de pantalla", "parametros generales"],
  },
  {
    id: "configuracion-tab-marca-blanca",
    name: "Marca Blanca: Empresa, Logos, Colores, Fondos y Fuentes",
    icon: "palette",
    path: "/configuracion?tab=marca-blanca",
    categoryTitle: "Administración & Seguridad",
    parentModuleName: "Configuración",
    kind: "pestaña",
    badge: "Solo ADMIN",
    roles: ["admin"],
    description: "Personalización visual completa por cliente: razón social, NIT, logos, wallpapers, paleta de colores y tipografía",
    keywords: ["marca blanca", "white label", "logo", "colores", "tema", "fuentes", "tipografia", "fondo de pantalla", "wallpaper", "cliente empresa", "personalizacion"],
  },
];

export function filterSearchEntriesByRole(entries: NavSearchEntry[], role?: string): NavSearchEntry[] {
  const r = (role || "").toLowerCase();
  return entries.filter((e) => !e.roles || e.roles.includes(r));
}

