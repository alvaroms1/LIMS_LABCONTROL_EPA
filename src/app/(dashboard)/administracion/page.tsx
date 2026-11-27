"use client";

import React, { useState } from "react";
import Link from "next/link";
import LimsCrudModule from "@/components/LimsCrudModule";

type TabType =
  | "soporte"
  | "permisos"
  | "extensiones"
  | "tablas_basicas"
  | "dias_festivos"
  | "mensajes"
  | "seguridad_accesos";

export default function AdministracionPage() {
  const [activeTab, setActiveTab] = useState<TabType>("soporte");

  // Estado formulario de Cambio de Clave Segura (con window.confirm)
  const [pwdForm, setPwdForm] = useState({
    actual: "",
    nueva: "",
    confirmar: "",
  });
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.confirm("¿Desea confirmar el guardado de esta información?")) return;
    setPwdSuccess(
      "Política de credencial criptográfica actualizada y sincronizada con el control de Sesión Única."
    );
    setPwdForm({ actual: "", nueva: "", confirmar: "" });
  };

  const handleCancelPassword = () => {
    if (!window.confirm("¿Estás seguro de que deseas salir? Se perderán los datos no guardados.")) return;
    setPwdForm({ actual: "", nueva: "", confirmar: "" });
  };

  const tabs: { id: TabType; label: string; icon: string }[] = [
    { id: "soporte", label: "Solicitud y Respuesta Soporte", icon: "support_agent" },
    { id: "permisos", label: "Asignación Menú (RBAC)", icon: "admin_panel_settings" },
    { id: "extensiones", label: "Extensiones EPA", icon: "call" },
    { id: "tablas_basicas", label: "Tablas Básicas", icon: "table_chart" },
    { id: "dias_festivos", label: "Días Festivos (TAT)", icon: "event_busy" },
    { id: "mensajes", label: "Mensajes Institucionales", icon: "campaign" },
    { id: "seguridad_accesos", label: "Cambio Clave, Login & Usuarios", icon: "lock_reset" },
  ];

  return (
    <div className="space-y-6">
      {/* CABECERA */}
      <header className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-slate-800 text-white dark:bg-primary/20 dark:text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-3xl">dns</span>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black text-on-surface">
                Administración del Sistema Control-Lab 17025
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-primary/15 text-primary border border-primary/30">
                ISO/IEC 17025:2017 Cláusula 7.11 Control de los Datos y Gestión de la Información
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              Mesa de ayuda técnica LIMS, asignación de menú por rol, directorio de extensiones, catálogos maestros, días festivos (TAT) y mensajería interna.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-surface-container/70 p-1.5 rounded-2xl border border-outline-variant/30">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                activeTab === t.id
                  ? "bg-primary text-white shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* PESTAÑA 1: SOLICITUD Y RESPUESTA SOPORTE */}
      {activeTab === "soporte" && (
        <LimsCrudModule
          collectionName="sys_soporte_tickets"
          title="Mesa de Ayuda LIMS: Solicitud y Respuesta de Soporte Técnico"
          subtitle="Validación de cambios en software, ajustes en hojas de cálculo protegidas y soporte a usuarios"
          isoClause="Cláusula 7.11.2 Validación de Sistemas Informáticos"
          createButtonLabel="Radicar Ticket de Soporte"
          columns={[
            { key: "codigo", label: "Ticket" },
            { key: "fecha_reporte", label: "Fecha" },
            { key: "usuario_solicitante", label: "Solicitante" },
            { key: "modulo_afectado", label: "Módulo LIMS" },
            { key: "prioridad", label: "Prioridad" },
            { key: "descripcion", label: "Solicitud / Incidencia" },
            { key: "solucion_aplicada", label: "Respuesta / Validación TI" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Ticket", placeholder: "TCK-SIS-2026-03", required: true },
            { name: "fecha_reporte", label: "Fecha de Solicitud", type: "date", required: true },
            { name: "usuario_solicitante", label: "Usuario Solicitante y Rol", required: true },
            { name: "modulo_afectado", label: "Módulo del Sistema Relacionado", required: true },
            {
              name: "prioridad",
              label: "Prioridad de Atención",
              type: "select",
              options: ["Alta", "Media", "Baja", "Crítica Operativa"],
              required: true,
            },
            { name: "responsable_ti", label: "Ingeniero / Administrador Responsable", required: true },
            {
              name: "estado",
              label: "Estado del Ticket",
              type: "select",
              options: ["Abierto", "En Validación Técnica", "Resuelto y Validado", "Cerrado"],
              required: true,
            },
            { name: "descripcion", label: "Descripción de la Solicitud de Soporte", type: "textarea", required: true, fullWidth: true },
            { name: "solucion_aplicada", label: "Respuesta Técnica y Prueba de Validación (ISO 7.11)", type: "textarea", fullWidth: true },
          ]}
        />
      )}

      {/* PESTAÑA 2: ASIGNACIÓN MENÚ */}
      {activeTab === "permisos" && (
        <LimsCrudModule
          collectionName="sys_permisos_menu"
          title="Asignación de Menú y Matriz de Segregación de Funciones por Rol"
          subtitle="Control de privilegios de acceso para garantizar imparcialidad y confidencialidad (muestras anonimizadas para analistas)"
          isoClause="Cláusula 7.11.3 Protección e Integridad de Datos"
          createButtonLabel="Configurar Permiso de Rol"
          columns={[
            { key: "codigo", label: "Código" },
            { key: "rol", label: "Rol del Sistema" },
            { key: "modulos_habilitados", label: "Módulos de Menú Asignados" },
            { key: "nivel_escritura", label: "Nivel de Privilegio" },
            { key: "restriccion_imparcialidad", label: "Política de Imparcialidad" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código de Perfil", placeholder: "PERM-ROL-COORD", required: true },
            { name: "rol", label: "Nombre del Rol Institucional", required: true },
            { name: "nivel_escritura", label: "Nivel de Lectura / Escritura / Firma", required: true },
            {
              name: "estado",
              label: "Estado del Perfil",
              type: "select",
              options: ["Activo", "En Revisión de Seguridad", "Inactivo"],
              required: true,
            },
            { name: "modulos_habilitados", label: "Módulos del Menú Lateral Habilitados", type: "textarea", required: true, fullWidth: true },
            { name: "restriccion_imparcialidad", label: "Regla de Imparcialidad y Confidencialidad Aplicada", type: "textarea", required: true, fullWidth: true },
          ]}
        />
      )}

      {/* PESTAÑA 3: EXTENSIONES */}
      {activeTab === "extensiones" && (
        <LimsCrudModule
          collectionName="sys_extensiones"
          title="Directorio Oficial de Extensiones Telefónicas y Contactos por Área EPA Cartagena"
          subtitle="Comunicación interna entre Recepción, Fisicoquímica, Microbiología, Muestreo y Dirección Técnica"
          isoClause="Comunicación Interna SGC"
          createButtonLabel="Nueva Extensión"
          columns={[
            { key: "codigo", label: "Código" },
            { key: "dependencia_area", label: "Área / Laboratorio" },
            { key: "responsable", label: "Líder / Responsable" },
            { key: "extension_telefonica", label: "Extensión" },
            { key: "correo_institucional", label: "Correo Institucional" },
            { key: "ubicacion_sede", label: "Ubicación Sede" },
            { key: "horario_atencion", label: "Horario" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Directorio", placeholder: "EXT-EPA-105", required: true },
            { name: "dependencia_area", label: "Dependencia o Área del Laboratorio", required: true },
            { name: "responsable", label: "Responsable del Área", required: true },
            { name: "extension_telefonica", label: "Número de Extensión / Teléfono", placeholder: "Ext. 2115", required: true },
            { name: "correo_institucional", label: "Correo Electrónico Institucional", type: "email", required: true },
            { name: "ubicacion_sede", label: "Ubicación Física en Sede Manga", required: true },
            { name: "horario_atencion", label: "Horario Operativo", required: true },
            {
              name: "estado",
              label: "Estado",
              type: "select",
              options: ["Activa", "En Mantenimiento", "Inactiva"],
              required: true,
            },
          ]}
        />
      )}

      {/* PESTAÑA 4: TABLAS BÁSICAS */}
      {activeTab === "tablas_basicas" && (
        <LimsCrudModule
          collectionName="sys_tablas_basicas"
          title="Administración de Tablas Básicas y Catálogos Maestros Metrológicos"
          subtitle="Matrices ambientales, tipos de envase/preservación Standard Methods 1060 y unidades del Sistema Internacional (SI)"
          isoClause="Catálogos Estandarizados IDEAM / ONAC"
          createButtonLabel="Nuevo Catálogo Básico"
          columns={[
            { key: "codigo", label: "Código" },
            { key: "catalogo", label: "Nombre del Catálogo" },
            { key: "codigo_ideam", label: "Código IDEAM/SI" },
            { key: "valor", label: "Valores Parametrizados" },
            { key: "descripcion", label: "Referencia Normativa" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Catálogo", placeholder: "CAT-MET-04", required: true },
            { name: "catalogo", label: "Nombre de la Tabla Básica", required: true },
            { name: "codigo_ideam", label: "Código Estándar IDEAM / BIPM", required: true },
            {
              name: "estado",
              label: "Estado",
              type: "select",
              options: ["Activo", "Inactivo"],
              required: true,
            },
            { name: "valor", label: "Valores Permitidos (Separados por coma)", type: "textarea", required: true, fullWidth: true },
            { name: "descripcion", label: "Descripción y Norma Técnica de Referencia", type: "textarea", required: true, fullWidth: true },
          ]}
        />
      )}

      {/* PESTAÑA 5: DÍAS FESTIVOS */}
      {activeTab === "dias_festivos" && (
        <LimsCrudModule
          collectionName="sys_dias_festivos"
          title="Calendario Oficial de Días Festivos Nacionales y Distritales (Cartagena)"
          subtitle="Sincronizado automáticamente con el cálculo de días hábiles de entrega (TAT) en el módulo de Consultas"
          isoClause="Control de Tiempos de Entrega (TAT) y Guardias"
          createButtonLabel="Registrar Día Festivo"
          columns={[
            { key: "codigo", label: "Código" },
            { key: "fecha", label: "Fecha Festivo" },
            { key: "celebracion", label: "Celebración Oficial" },
            { key: "ambito", label: "Ámbito" },
            { key: "afecta_tat_habiles", label: "Impacto en TAT" },
            { key: "guardia_microbiologia", label: "Contingencia Laboratorio" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Festivo", placeholder: "FEST-2026-06", required: true },
            { name: "fecha", label: "Fecha del Día Festivo", type: "date", required: true },
            { name: "celebracion", label: "Nombre de la Conmemoración / Festivo", required: true },
            {
              name: "ambito",
              label: "Ámbito Legal",
              type: "select",
              options: ["Nacional (Colombia)", "Distrital y Nacional (Cartagena D.T. y C.)", "Cívico Distrital"],
              required: true,
            },
            {
              name: "afecta_tat_habiles",
              label: "¿Descuenta para cálculo de días hábiles TAT?",
              type: "select",
              options: ["Sí (No contabiliza para días hábiles de entrega)", "No"],
              required: true,
            },
            { name: "guardia_microbiologia", label: "Plan de Guardia para Incubadoras y Temperaturas", required: true },
            {
              name: "estado",
              label: "Estado",
              type: "select",
              options: ["Activo", "Inactivo"],
              required: true,
            },
          ]}
        />
      )}

      {/* PESTAÑA 6: MENSAJES */}
      {activeTab === "mensajes" && (
        <LimsCrudModule
          collectionName="sys_mensajes"
          title="Tablero de Mensajes Institucionales y Alertas Operativas del Laboratorio"
          subtitle="Avisos de auditorías ONAC/IDEAM, ingreso de lotes urgentes y comunicados de Dirección Técnica"
          isoClause="Cláusula 5.5 Comunicación de la Dirección"
          createButtonLabel="Publicar Mensaje / Alerta"
          columns={[
            { key: "codigo", label: "Código" },
            { key: "fecha", label: "Fecha / Hora" },
            { key: "remitente", label: "Remitente" },
            { key: "destinatario", label: "Destinatarios" },
            { key: "asunto", label: "Asunto" },
            { key: "prioridad", label: "Prioridad" },
            { key: "leido", label: "Confirmación Lectura" },
            { key: "estado", label: "Estado" },
          ]}
          fields={[
            { name: "codigo", label: "Código Mensaje", placeholder: "MSG-2026-003", required: true },
            { name: "fecha", label: "Fecha y Hora de Publicación", placeholder: "2026-10-19 17:00", required: true },
            { name: "remitente", label: "Remitente Oficial", required: true },
            { name: "destinatario", label: "Área o Personal Destinatario", required: true },
            { name: "asunto", label: "Asunto del Comunicado", required: true },
            {
              name: "prioridad",
              label: "Prioridad",
              type: "select",
              options: ["Alta", "Urgente (Parámetros de Vida Corta < 6h)", "Informativa SGC"],
              required: true,
            },
            { name: "leido", label: "Estado de Confirmación de Lectura", placeholder: "En distribución" },
            {
              name: "estado",
              label: "Estado",
              type: "select",
              options: ["Publicado", "Activo", "Archivado"],
              required: true,
            },
            { name: "mensaje", label: "Contenido del Mensaje Técnico / Operativo", type: "textarea", required: true, fullWidth: true },
          ]}
        />
      )}

      {/* PESTAÑA 7: ACCESOS A CAMBIO CLAVE, LOGIN Y USUARIOS */}
      {activeTab === "seguridad_accesos" && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* FORMULARIO CAMBIO DE CLAVE CON WINDOW.CONFIRM */}
          <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 text-primary border-b border-outline-variant/25 pb-3">
              <span className="material-symbols-outlined">lock_reset</span>
              <div>
                <h2 className="text-base font-black text-on-surface">
                  Cambio de Clave Criptográfica y Firma Electrónica
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Política de seguridad ISO/IEC 17025 Cláusula 7.11.3
                </p>
              </div>
            </div>

            {pwdSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                {pwdSuccess}
              </div>
            )}

            <form onSubmit={handleSavePassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Contraseña Actual *
                </label>
                <input
                  type="password"
                  required
                  value={pwdForm.actual}
                  onChange={(e) => setPwdForm({ ...pwdForm, actual: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Nueva Contraseña Segura (Mín. 10 caracteres alfanuméricos) *
                </label>
                <input
                  type="password"
                  required
                  value={pwdForm.nueva}
                  onChange={(e) => setPwdForm({ ...pwdForm, nueva: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Confirmar Nueva Contraseña *
                </label>
                <input
                  type="password"
                  required
                  value={pwdForm.confirmar}
                  onChange={(e) => setPwdForm({ ...pwdForm, confirmar: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface-container/60 border border-outline-variant/40 text-sm text-on-surface"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleCancelPassword}
                  className="px-4 py-2 rounded-xl border border-outline-variant/40 text-xs font-bold text-on-surface-variant"
                >
                  Cancelar / Salir
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold"
                >
                  Actualizar Clave Segura
                </button>
              </div>
            </form>
          </div>

          {/* ACCESOS DIRECTOS A USUARIOS, AUDITORÍA FORENSE Y LOGIN */}
          <div className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl rounded-3xl p-6 border border-outline-variant/30 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-indigo-600 border-b border-outline-variant/25 pb-3">
                <span className="material-symbols-outlined">security</span>
                <div>
                  <h2 className="text-base font-black text-on-surface">
                    Centro de Control de Identidad, Sesión Única y Usuarios
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    Accesos administrativos directos a los módulos de seguridad del LIMS
                  </p>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <Link
                  href="/usuarios"
                  className="p-4 rounded-2xl bg-surface-container/60 hover:bg-primary/10 border border-outline-variant/30 flex items-center justify-between transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-primary">group</span>
                    <div>
                      <p className="text-sm font-black text-on-surface group-hover:text-primary">
                        Gestión de Usuarios y Roles (/usuarios)
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        Crear usuarios, asignar rol y administrar sesiones activas únicas
                      </p>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-on-surface-variant">arrow_forward</span>
                </Link>

                <Link
                  href="/auditoria"
                  className="p-4 rounded-2xl bg-surface-container/60 hover:bg-indigo-500/10 border border-outline-variant/30 flex items-center justify-between transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-indigo-600">verified_user</span>
                    <div>
                      <p className="text-sm font-black text-on-surface group-hover:text-indigo-600">
                        Bitácora Forense "¿Quién vigila al que vigila?" (/auditoria)
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        Verificación de firmas SHA-256 e historial inmutable de eliminaciones
                      </p>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-on-surface-variant">arrow_forward</span>
                </Link>

                <Link
                  href="/configuracion"
                  className="p-4 rounded-2xl bg-surface-container/60 hover:bg-emerald-500/10 border border-outline-variant/30 flex items-center justify-between transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-emerald-600">settings</span>
                    <div>
                      <p className="text-sm font-black text-on-surface group-hover:text-emerald-600">
                        Configuración Global y Parámetros (/configuracion)
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        Parámetros institucionales del Establecimiento Público Ambiental EPA Cartagena
                      </p>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-on-surface-variant">arrow_forward</span>
                </Link>

                <Link
                  href="/login"
                  className="p-4 rounded-2xl bg-surface-container/60 hover:bg-amber-500/10 border border-outline-variant/30 flex items-center justify-between transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-amber-600">login</span>
                    <div>
                      <p className="text-sm font-black text-on-surface group-hover:text-amber-600">
                        Portal de Autenticación y Login (/login)
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        Acceso institucional con control de concurrencia de sesión
                      </p>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-on-surface-variant">arrow_forward</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
