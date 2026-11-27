"use client";

import React, { useEffect, useState } from "react";
import { OPEN_PALETTE_EVENT } from "./navConfig";

export default function HeaderNavControls() {
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.userAgent));
  }, []);

  const openSearch = () => {
    window.dispatchEvent(new Event(OPEN_PALETTE_EVENT));
  };

  return (
    <button
      type="button"
      onClick={openSearch}
      aria-label="Abrir buscador global"
      className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-surface-container/70 hover:bg-surface-container border border-outline-variant/40 hover:border-primary/50 text-on-surface-variant hover:text-on-surface transition-all cursor-pointer group shadow-2xs"
    >
      <span className="material-symbols-outlined text-[18px] text-on-surface-variant group-hover:text-primary transition-colors">
        search
      </span>
      <span className="text-xs font-medium text-on-surface-variant/80 group-hover:text-on-surface hidden sm:inline">
        Buscar módulos, pestañas o datos…
      </span>
      <kbd className="text-[10px] font-bold text-on-surface-variant/90 bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded-md border border-outline-variant/40 shadow-xs">
        {isMac ? "⌘K" : "Ctrl K"}
      </kbd>
    </button>
  );
}
