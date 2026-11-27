"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useRoleContext } from "@/contexts/UserRoleContext";
import { useBranding } from "@/contexts/BrandingContext";
import {
  NAV_SEARCH_ENTRIES,
  NavSearchEntry,
  OPEN_PALETTE_EVENT,
  RECENT_NAV_KEY,
  filterSearchEntriesByRole,
} from "./navConfig";

interface Section {
  title: string;
  icon: string;
  entries: NavSearchEntry[];
}

const normalize = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function CommandPalette() {
  const router = useRouter();
  const { effectiveRole: userRole } = useRoleContext();
  const { branding } = useBranding();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [recents, setRecents] = useState<string[]>([]);
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.userAgent));
  }, []);

  // Entradas permitidas según el rol del usuario (protección ISO 17025)
  const allowedEntries = useMemo(
    () => filterSearchEntriesByRole(NAV_SEARCH_ENTRIES, userRole),
    [userRole]
  );

  const open = useCallback(() => {
    const dlg = dialogRef.current;
    if (!dlg || dlg.open) return;
    try {
      setRecents(JSON.parse(localStorage.getItem(RECENT_NAV_KEY) || "[]"));
    } catch {
      setRecents([]);
    }
    setQuery("");
    setActive(0);
    dlg.showModal();
    inputRef.current?.focus();
  }, []);

  // Atajo global Ctrl/⌘ + K y evento personalizado lims:open-palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (dialogRef.current?.open) dialogRef.current.close();
        else open();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_PALETTE_EVENT, open);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_PALETTE_EVENT, open);
    };
  }, [open]);

  // Secciones calculadas
  const sections = useMemo<Section[]>(() => {
    const q = normalize(query.trim());

    if (!q) {
      const out: Section[] = [];

      // 1. Visitados recientemente
      const recentEntries = recents
        .map((p) => allowedEntries.find((e) => e.path === p))
        .filter((e): e is NavSearchEntry => Boolean(e))
        .slice(0, 5);

      if (recentEntries.length > 0) {
        out.push({
          title: "Visitados recientemente",
          icon: "history",
          entries: recentEntries,
        });
      }

      // 2. Accesos directos frecuentes y pestañas clave solicitadas
      const quickPicks = [
        "calibracion-tab-proveedores",
        "ensayos-main",
        "estaciones-main",
        "sgc-tab-doc",
        "personal-tab-expedientes",
        "reportes-tab-generador",
        "usuarios-main",
        "auditoria-tab-sesiones",
      ]
        .map((id) => allowedEntries.find((e) => e.id === id))
        .filter((e): e is NavSearchEntry => Boolean(e));

      if (quickPicks.length > 0) {
        out.push({
          title: "Accesos Rápidos y Pestañas Frecuentes",
          icon: "bolt",
          entries: quickPicks,
        });
      }

      // 3. Agrupados por macro-categoría
      const categoryMap = new Map<string, NavSearchEntry[]>();
      allowedEntries.forEach((entry) => {
        const cat = entry.categoryTitle;
        if (!categoryMap.has(cat)) categoryMap.set(cat, []);
        categoryMap.get(cat)!.push(entry);
      });

      categoryMap.forEach((entries, catTitle) => {
        const firstIcon = entries[0]?.icon || "folder";
        out.push({
          title: catTitle,
          icon: firstIcon,
          entries,
        });
      });

      return out;
    }

    // Búsqueda por palabras / tokens (soporta tildes, mayúsculas y sinónimos)
    const tokens = q.split(/\s+/).filter(Boolean);
    const matches = allowedEntries.filter((e) => {
      const haystack = normalize(
        [
          e.name,
          e.description,
          e.parentModuleName || "",
          e.categoryTitle,
          e.badge || "",
          e.kind,
          ...(e.keywords || []),
        ].join(" ")
      );
      return tokens.every((token) => haystack.includes(token));
    });

    if (matches.length === 0) return [];

    // Separar resultados entre Módulos y Pestañas/Submódulos
    const pestanas = matches.filter((m) => m.kind === "pestaña");
    const modulos = matches.filter((m) => m.kind === "modulo");

    const searchOut: Section[] = [];
    if (pestanas.length > 0) {
      searchOut.push({
        title: `Pestañas y Submódulos (${pestanas.length})`,
        icon: "tab",
        entries: pestanas,
      });
    }
    if (modulos.length > 0) {
      searchOut.push({
        title: `Módulos Principales (${modulos.length})`,
        icon: "view_compact",
        entries: modulos,
      });
    }

    return searchOut;
  }, [query, recents, allowedEntries]);

  const flat = useMemo(() => sections.flatMap((s) => s.entries), [sections]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-idx="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = (entry?: NavSearchEntry) => {
    if (!entry) return;
    dialogRef.current?.close();

    // Guardar en historial de recientes
    try {
      const prev: string[] = JSON.parse(localStorage.getItem(RECENT_NAV_KEY) || "[]");
      const next = [entry.path, ...prev.filter((p) => p !== entry.path)].slice(0, 8);
      localStorage.setItem(RECENT_NAV_KEY, JSON.stringify(next));
    } catch {
      // storage no disponible
    }

    const url = entry.path;
    const tabMatch = url.match(/[?&]tab=([^&]+)/);

    // Navegación Next.js
    router.push(url);

    // Si tiene parámetro ?tab=..., notificar a las páginas para cambio instantáneo
    if (tabMatch) {
      const targetTab = tabMatch[1];
      window.dispatchEvent(
        new CustomEvent("lims:tab-change", {
          detail: { tab: targetTab, path: url },
        })
      );
    }
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (flat.length ? (a + 1) % flat.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (flat.length ? (a - 1 + flat.length) % flat.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(flat[active]);
    }
  };

  let idx = -1;

  return (
    <dialog
      ref={dialogRef}
      aria-label="Buscador global del sistema LIMS"
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
      className="nav-palette-anim print:hidden m-auto mt-[10vh] w-[min(44rem,calc(100vw-2rem))] p-0 rounded-3xl border border-outline-variant/40 bg-white dark:bg-slate-900 text-on-surface shadow-2xl overflow-hidden backdrop:bg-slate-900/60 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col max-h-[76vh]">
        {/* Campo de búsqueda */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-outline-variant/30 bg-surface-container-low/40">
          <span className="material-symbols-outlined text-primary text-[24px]">search</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="Buscar: proveedores, archivos, resultados, estaciones, analistas, reportes…"
            role="combobox"
            aria-expanded="true"
            aria-controls="lims-palette-list"
            aria-activedescendant={flat.length ? `lims-palette-opt-${active}` : undefined}
            aria-autocomplete="list"
            className="flex-1 bg-transparent outline-none text-sm font-medium text-on-surface placeholder:text-on-surface-variant/70"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-on-surface-variant hover:text-on-surface p-1 rounded-lg"
              aria-label="Limpiar búsqueda"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          )}
          <kbd className="text-[10px] font-bold text-on-surface-variant bg-surface-container px-2 py-1 rounded-lg border border-outline-variant/40">
            Esc
          </kbd>
        </div>

        {/* Sugerencias de búsqueda rápida cuando está vacío */}
        {!query && (
          <div className="px-5 py-2 border-b border-outline-variant/20 bg-surface-container-lowest flex items-center gap-2 overflow-x-auto text-[11px] custom-scrollbar">
            <span className="text-on-surface-variant/80 font-bold shrink-0">Buscar rápido:</span>
            {[
              { label: "Proveedores", q: "proveedores" },
              { label: "Archivos SGC", q: "archivos" },
              { label: "Resultados", q: "resultados" },
              { label: "Estaciones", q: "estaciones" },
              { label: "Analistas", q: "analistas" },
              { label: "Reportes", q: "reportes" },
              { label: "Sesiones", q: "sesiones" },
            ].map((chip) => (
              <button
                key={chip.q}
                type="button"
                onClick={() => setQuery(chip.q)}
                className="px-2.5 py-0.5 rounded-full bg-surface-container hover:bg-primary/10 hover:text-primary border border-outline-variant/30 text-on-surface-variant font-medium transition-colors cursor-pointer shrink-0"
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}

        {/* Lista de Resultados */}
        <ul
          ref={listRef}
          id="lims-palette-list"
          role="listbox"
          aria-label="Resultados de búsqueda"
          className="flex-1 overflow-y-auto custom-scrollbar p-2"
        >
          {sections.length === 0 && (
            <li className="flex flex-col items-center justify-center gap-2 py-14 text-on-surface-variant">
              <span className="material-symbols-outlined text-5xl text-outline-variant/80">search_off</span>
              <p className="text-sm font-semibold text-on-surface">No se encontraron resultados para “{query}”</p>
              <p className="text-xs text-on-surface-variant text-center max-w-sm">
                Intenta con términos como <span className="text-primary font-bold">proveedores</span>, <span className="text-primary font-bold">archivos</span>, <span className="text-primary font-bold">estaciones</span>, <span className="text-primary font-bold">analistas</span> o <span className="text-primary font-bold">resultados</span>.
              </p>
            </li>
          )}

          {sections.map((section) => (
            <li key={section.title} role="presentation" className="mb-2">
              <div className="flex items-center gap-1.5 px-3 pt-3 pb-1.5 text-[10px] font-black uppercase tracking-wider text-on-surface-variant/80">
                <span className="material-symbols-outlined text-[14px] text-primary">{section.icon}</span>
                {section.title}
              </div>
              <ul role="presentation">
                {section.entries.map((entry) => {
                  idx += 1;
                  const i = idx;
                  const isActive = i === active;
                  const isTab = entry.kind === "pestaña";

                  return (
                    <li
                      key={`${section.title}-${entry.id}-${entry.path}`}
                      id={`lims-palette-opt-${i}`}
                      data-idx={i}
                      role="option"
                      aria-selected={isActive}
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(entry)}
                      className={`flex items-start gap-3 px-3 py-2.5 rounded-2xl cursor-pointer transition-all duration-150 ${
                        isActive
                          ? "bg-primary/10 ring-1 ring-primary/30 shadow-xs"
                          : "hover:bg-surface-container/60"
                      }`}
                    >
                      {/* Icono con diferenciador para pestaña o módulo */}
                      <span
                        className={`grid place-items-center w-10 h-10 shrink-0 rounded-xl border mt-0.5 transition-colors ${
                          isActive
                            ? "bg-primary text-on-primary border-primary shadow-xs"
                            : isTab
                            ? "bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-900"
                            : "bg-surface-container-low text-primary border-outline-variant/40"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[20px]">{entry.icon}</span>
                      </span>

                      {/* Información y Jerarquía */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-[13px] font-bold leading-tight ${
                              isActive ? "text-primary" : "text-on-surface"
                            }`}
                          >
                            {entry.name}
                          </span>

                          {/* Tipo de elemento: PESTAÑA o MÓDULO */}
                          <span
                            className={`px-1.5 py-0.2 rounded-md text-[9px] font-black uppercase tracking-wider ${
                              isTab
                                ? "bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800"
                                : "bg-primary/10 text-primary border border-primary/20"
                            }`}
                          >
                            {isTab ? "Pestaña" : "Módulo"}
                          </span>

                          {/* Badge adicional si existe (ej. ISO 17025, Res 2115, etc.) */}
                          {entry.badge && (
                            <span className="px-1.5 py-0.2 rounded-md text-[9px] font-bold bg-surface-container text-on-surface-variant border border-outline-variant/40">
                              {entry.badge}
                            </span>
                          )}
                        </div>

                        {/* Breadcrumbs de ubicación en el sistema */}
                        <div className="flex items-center gap-1 mt-0.5 text-[11px] text-on-surface-variant/90 leading-tight">
                          <span className="font-semibold text-primary/90">{entry.categoryTitle}</span>
                          {entry.parentModuleName && (
                            <>
                              <span className="text-outline">›</span>
                              <span className="font-medium">{entry.parentModuleName}</span>
                            </>
                          )}
                          <span className="text-outline">·</span>
                          <span className="truncate">{entry.description}</span>
                        </div>
                      </div>

                      {/* Indicador de acción */}
                      <span
                        className={`material-symbols-outlined text-[18px] text-primary self-center transition-all ${
                          isActive ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-1"
                        }`}
                      >
                        keyboard_return
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>

        {/* Pie de navegación con ayuda de teclado */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-outline-variant/30 bg-surface-container-low/70 text-[11px] text-on-surface-variant">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded-md bg-surface-container border border-outline-variant/40 font-bold">↑↓</kbd>
              navegar
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded-md bg-surface-container border border-outline-variant/40 font-bold">Enter</kbd>
              ir a la pestaña
            </span>
            <span className="hidden sm:flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded-md bg-surface-container border border-outline-variant/40 font-bold">Esc</kbd>
              cerrar
            </span>
          </div>
          <span className="flex items-center gap-1 font-bold text-primary">
            <span className="material-symbols-outlined text-[14px]">verified</span>
            {branding.app_name} · {branding.accreditation_text || "ISO/IEC 17025"}
          </span>
        </div>
      </div>
    </dialog>
  );
}
