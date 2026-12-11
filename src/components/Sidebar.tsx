"use client";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRoleContext } from "@/contexts/UserRoleContext";
import { useBranding } from "@/contexts/BrandingContext";
import {
  NAV_CATEGORIES,
  HOME_ITEM,
  SIDEBAR_WIDTH,
  OPEN_PALETTE_EVENT,
  RECENT_NAV_KEY,
  filterNavByRole,
  findNavLocation,
  isPathActive,
} from "@/components/navigation/navConfig";
import CommandPalette from "@/components/navigation/CommandPalette";

const FILL_ON = "'FILL' 1, 'wght' 500, 'GRAD' 0, 'opsz' 24";
const FILL_OFF = "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24";

export default function Sidebar() {
  const pathname = usePathname();
  const { effectiveRole: userRole } = useRoleContext();
  const { branding } = useBranding();
  const categories = useMemo(() => filterNavByRole(NAV_CATEGORIES, userRole), [userRole]);

  const [mounted, setMounted] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [pinned, setPinned] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const [panelPos, setPanelPos] = useState({ top: 0, arrow: 28 });
  const [isMac, setIsMac] = useState(false);

  const railRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const openTimer = useRef<number | undefined>(undefined);
  const closeTimer = useRef<number | undefined>(undefined);
  const openIdRef = useRef<string | null>(null);
  const pinnedRef = useRef(false);
  const focusFirstOnOpen = useRef(false);

  openIdRef.current = openId;
  pinnedRef.current = pinned;

  useEffect(() => {
    setMounted(true);
    setIsMac(/Mac|iPhone|iPad/.test(navigator.userAgent));
  }, []);

  const clearTimers = () => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
  };

  const openCategory = useCallback((id: string, pin: boolean) => {
    const el = triggerRefs.current[id];
    if (!el) return;
    clearTimers();
    const rect = el.getBoundingClientRect();
    setAnchorRect(rect);
    setPanelPos((p) => ({ ...p, top: rect.top - 14 }));
    setOpenId(id);
    setPinned(pin);
  }, []);

  const closeFlyout = useCallback((returnFocus = false) => {
    clearTimers();
    const current = openIdRef.current;
    if (returnFocus && current) triggerRefs.current[current]?.focus();
    setOpenId(null);
    setPinned(false);
  }, []);

  const scheduleClose = useCallback(() => {
    if (pinnedRef.current) return;
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => closeFlyout(), 220);
  }, [closeFlyout]);

  const isTouchOnly = () =>
    typeof window !== "undefined" && window.matchMedia?.("(hover: none)").matches;

  const handleTriggerEnter = (id: string) => {
    if (isTouchOnly()) return;
    window.clearTimeout(closeTimer.current);
    if (openIdRef.current) {
      if (openIdRef.current !== id) openCategory(id, false);
      return;
    }
    window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(() => openCategory(id, false), 90);
  };

  const handleTriggerLeave = () => {
    if (isTouchOnly()) return;
    window.clearTimeout(openTimer.current);
    scheduleClose();
  };

  const handleTriggerClick = (e: React.MouseEvent, id: string) => {
    if (openIdRef.current === id && pinnedRef.current) {
      closeFlyout();
      return;
    }
    // e.detail === 0 → activado con teclado (Enter / Espacio)
    focusFirstOnOpen.current = e.detail === 0;
    openCategory(id, true);
  };

  // Posición del panel: alineado al botón y sin salirse de la pantalla
  useLayoutEffect(() => {
    if (!openId || !anchorRect || !panelRef.current) return;
    const h = panelRef.current.offsetHeight;
    const vh = window.innerHeight;
    const top = Math.max(12, Math.min(anchorRect.top - 14, vh - h - 12));
    const center = anchorRect.top + anchorRect.height / 2 - top;
    setPanelPos({ top, arrow: Math.max(22, Math.min(center, h - 22)) });
  }, [openId, anchorRect]);

  // Foco al primer enlace si se abrió con teclado
  useEffect(() => {
    if (openId && focusFirstOnOpen.current) {
      focusFirstOnOpen.current = false;
      panelRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    }
  }, [openId]);

  // Cerrar al navegar y registrar módulos recientes
  useEffect(() => {
    closeFlyout();
    const loc = findNavLocation(pathname);
    if (!loc || loc.item.path !== pathname) return;
    try {
      const prev: string[] = JSON.parse(localStorage.getItem(RECENT_NAV_KEY) || "[]");
      const next = [pathname, ...prev.filter((p) => p !== pathname)].slice(0, 5);
      localStorage.setItem(RECENT_NAV_KEY, JSON.stringify(next));
    } catch {
      /* almacenamiento no disponible */
    }
  }, [pathname, closeFlyout]);

  // Clic fuera, Escape y redimensionamiento
  useEffect(() => {
    if (!openId) return;
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (railRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      closeFlyout();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeFlyout(true);
    };
    const onResize = () => closeFlyout();
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [openId, closeFlyout]);

  useEffect(() => () => clearTimers(), []);

  const openCat = categories.find((c) => c.id === openId) || null;
  const homeActive = pathname === HOME_ITEM.path;
  const twoColumns = (openCat?.items.length || 0) >= 4;

  return (
    <>
      <aside
        ref={railRef}
        aria-label="Navegación principal"
        className="print:hidden backdrop-blur-xl border-r border-outline-variant/30 shadow-lg"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          bottom: 0,
          width: SIDEBAR_WIDTH,
          height: "100dvh",
          zIndex: 50,
          display: "flex",
          flexDirection: "column",
          backgroundColor: "var(--branding-sidebar-bg, rgba(255, 255, 255, 0.72))",
        }}
      >
        {/* LOGO */}
        <div className="h-16 px-2 flex items-center justify-center shrink-0 border-b border-outline-variant/30">
          <Link
            href="/"
            aria-label="Ir al inicio"
            className="bg-white p-1.5 rounded-xl shadow-sm border border-outline-variant/30 w-full flex items-center justify-center hover:shadow-md transition-shadow"
          >
            <img
              src={branding.logo_url || "/logo-epa.png"}
              alt={branding.company_name || "Logo"}
              className="w-full object-contain"
              style={{ maxHeight: "38px" }}
            />
          </Link>
        </div>

        {/* RAIL DE MÓDULOS */}
        <nav className="flex-1 flex flex-col items-stretch gap-1 px-2 py-3 overflow-y-auto custom-scrollbar">
          {/* Inicio */}
          <Link
            href={HOME_ITEM.path}
            aria-current={homeActive ? "page" : undefined}
            className="group relative flex flex-col items-center gap-1 py-1.5 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
          >
            {homeActive && (
              <span aria-hidden className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-7 rounded-r-full bg-primary" />
            )}
            <span
              className={`grid place-items-center w-11 h-9 rounded-xl transition-all duration-200 ${
                homeActive
                  ? "bg-primary/15 text-primary shadow-xs"
                  : "text-on-surface-variant group-hover:bg-surface-container group-hover:text-on-surface"
              }`}
            >
              <span
                className="material-symbols-outlined text-[22px] transition-transform duration-200 group-hover:scale-110"
                style={{ fontVariationSettings: homeActive ? FILL_ON : FILL_OFF }}
              >
                {HOME_ITEM.icon}
              </span>
            </span>
            <span
              className={`text-[10px] leading-tight font-bold tracking-tight ${
                homeActive ? "text-primary" : "text-on-surface-variant group-hover:text-on-surface"
              }`}
            >
              Inicio
            </span>
          </Link>

          <div aria-hidden className="mx-3 my-1.5 h-px bg-outline-variant/40" />

          {/* Categorías */}
          {categories.map((cat) => {
            const isActive = cat.items.some((i) => isPathActive(pathname, i.path));
            const isOpen = openId === cat.id;
            return (
              <button
                key={cat.id}
                ref={(el) => {
                  triggerRefs.current[cat.id] = el;
                }}
                type="button"
                aria-expanded={isOpen}
                aria-controls={isOpen ? "lims-nav-flyout" : undefined}
                aria-label={cat.title}
                onMouseEnter={() => handleTriggerEnter(cat.id)}
                onMouseLeave={handleTriggerLeave}
                onClick={(e) => handleTriggerClick(e, cat.id)}
                className="group relative w-full flex flex-col items-center gap-1 py-1.5 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary/60 cursor-pointer"
              >
                {isActive && (
                  <span aria-hidden className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-7 rounded-r-full bg-primary" />
                )}
                <span
                  className={`relative grid place-items-center w-11 h-9 rounded-xl transition-all duration-200 ${
                    isActive
                      ? "bg-primary/15 text-primary shadow-xs"
                      : isOpen
                      ? "bg-surface-container text-on-surface"
                      : "text-on-surface-variant group-hover:bg-surface-container group-hover:text-on-surface"
                  } ${isOpen ? "ring-1 ring-primary/30" : ""}`}
                >
                  <span
                    className="material-symbols-outlined text-[22px] transition-transform duration-200 group-hover:scale-110"
                    style={{ fontVariationSettings: isActive || isOpen ? FILL_ON : FILL_OFF }}
                  >
                    {cat.icon}
                  </span>
                </span>
                <span
                  className={`text-[9.5px] leading-[1.15] font-bold tracking-tight text-center whitespace-pre-line px-0.5 ${
                    isActive ? "text-primary" : "text-on-surface-variant group-hover:text-on-surface"
                  }`}
                >
                  {cat.shortTitle}
                </span>
              </button>
            );
          })}
        </nav>

        {/* PIE: versión y rol */}
        <div className="shrink-0 px-2 py-3 border-t border-outline-variant/30 flex flex-col items-center gap-1.5">
          <span className="w-full text-center text-[9px] font-extrabold uppercase text-primary px-1 py-0.5 rounded bg-primary/10 truncate">
            {userRole || "director"}
          </span>
          <span className="text-[9px] font-bold text-on-surface-variant tracking-wider truncate w-full text-center">
            {branding.app_short_name || "Control-Lab v3.0"}
          </span>
        </div>
      </aside>

      {/* PANEL FLOTANTE DE SUBMÓDULOS */}
      {mounted &&
        openCat &&
        createPortal(
          <div
            ref={panelRef}
            id="lims-nav-flyout"
            role="region"
            aria-label={openCat.title}
            onMouseEnter={() => window.clearTimeout(closeTimer.current)}
            onMouseLeave={scheduleClose}
            onBlur={(e) => {
              const next = e.relatedTarget as Node | null;
              if (!next) return;
              if (panelRef.current?.contains(next) || railRef.current?.contains(next)) return;
              closeFlyout();
            }}
            className="print:hidden fixed z-[60]"
            style={{
              left: `calc(${SIDEBAR_WIDTH} + 10px)`,
              top: panelPos.top,
              maxWidth: `calc(100vw - ${SIDEBAR_WIDTH} - 24px)`,
            }}
          >
            {/* Flecha hacia el rail */}
            <span
              aria-hidden
              className="absolute -left-[7px] w-3.5 h-3.5 rotate-45 bg-white dark:bg-slate-900 border-l border-b border-outline-variant/40 z-10"
              style={{ top: panelPos.arrow - 7 }}
            />
            <div
              key={openCat.id}
              className={`nav-flyout-anim relative rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-outline-variant/40 shadow-2xl overflow-hidden max-h-[calc(100dvh-24px)] flex flex-col ${
                twoColumns
                  ? "w-[min(36rem,calc(100vw-6.75rem))]"
                  : "w-[min(24rem,calc(100vw-6.75rem))]"
              }`}
            >
              {/* Encabezado */}
              <div className="flex items-center gap-3 px-5 pt-4 pb-3 border-b border-outline-variant/30">
                <span className="grid place-items-center w-10 h-10 shrink-0 rounded-2xl bg-primary/10 text-primary">
                  <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: FILL_ON }}>
                    {openCat.icon}
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-black text-on-surface leading-tight truncate">{openCat.title}</p>
                  <p className="text-[11px] text-on-surface-variant leading-snug">{openCat.description}</p>
                </div>
                <span className="text-[10px] font-bold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full shrink-0">
                  {openCat.items.length} módulos
                </span>
              </div>

              {/* Submódulos */}
              <div className={`grid gap-1 p-2 overflow-y-auto custom-scrollbar ${twoColumns ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
                {openCat.items.map((item) => {
                  const active = isPathActive(pathname, item.path);
                  return (
                    <Link
                      key={item.path}
                      href={item.path}
                      onClick={() => closeFlyout()}
                      aria-current={active ? "page" : undefined}
                      className={`group/item flex items-start gap-3 p-3 rounded-2xl transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                        active ? "bg-primary/10 ring-1 ring-primary/20" : "hover:bg-surface-container/80"
                      }`}
                    >
                      <span
                        className={`grid place-items-center w-10 h-10 shrink-0 rounded-xl border transition-colors ${
                          active
                            ? "bg-primary text-on-primary border-primary"
                            : "bg-surface-container-low text-primary border-outline-variant/40 group-hover/item:border-primary/30 group-hover/item:bg-primary/10"
                        }`}
                      >
                        <span
                          className="material-symbols-outlined text-[20px]"
                          style={{ fontVariationSettings: active ? FILL_ON : FILL_OFF }}
                        >
                          {item.icon}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span
                            className={`text-[13px] font-bold leading-tight ${active ? "text-primary" : "text-on-surface"}`}
                          >
                            {item.name}
                          </span>
                          {item.badge && (
                            <span className="px-1.5 py-0.5 rounded-md text-[9px] font-black bg-primary/10 text-primary border border-primary/20 shrink-0">
                              {item.badge}
                            </span>
                          )}
                        </span>
                        <span className="block mt-0.5 text-[11px] leading-snug text-on-surface-variant">
                          {item.description}
                        </span>
                      </span>
                      <span className="material-symbols-outlined self-center text-[16px] text-primary opacity-0 -translate-x-1 transition-all duration-150 group-hover/item:opacity-100 group-hover/item:translate-x-0">
                        arrow_forward
                      </span>
                    </Link>
                  );
                })}
              </div>

              {/* Pie */}
              <div className="flex items-center justify-between gap-3 px-5 py-2.5 border-t border-outline-variant/30 bg-surface-container-low/60">
                <span className="flex items-center gap-1 text-[10px] font-bold text-on-surface-variant">
                  <span className="material-symbols-outlined text-[13px] text-primary">verified</span>
                  {branding.accreditation_text || "ISO/IEC 17025:2017"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    closeFlyout();
                    window.dispatchEvent(new Event(OPEN_PALETTE_EVENT));
                  }}
                  className="flex items-center gap-1.5 text-[10px] font-bold text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
                >
                  Buscar en todo el sistema
                  <kbd className="hidden md:inline px-1.5 py-0.5 rounded-md bg-surface-container border border-outline-variant/40">
                    {isMac ? "⌘K" : "Ctrl K"}
                  </kbd>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* BUSCADOR GLOBAL (Ctrl/⌘ + K) */}
      <CommandPalette />
    </>
  );
}
