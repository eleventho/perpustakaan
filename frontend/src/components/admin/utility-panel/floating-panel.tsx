"use client";

import * as React from "react";
import {
  GripVertical,
  X,
  Minimize2,
  Maximize2,
  Pin,
  PinOff,
  ChevronRight,
  Plus,
} from "lucide-react";
import { useUtilityPanel } from "./utility-panel-context";
import { UTILITY_MODULES_REGISTRY } from "./registry";

const MIN_TOP_Y = 72; // Jaga jarak aman di bawah topbar (64px)

export function FloatingPanel() {
  const {
    isOpen,
    isMinimized,
    isPinned,
    isPersistent,
    positionY,
    activeModuleId,
    closePanel,
    toggleMinimize,
    setIsPinned,
    setIsPersistent,
    setPositionY,
    setActiveModuleId,
  } = useUtilityPanel();

  const panelRef = React.useRef<HTMLElement>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const dragStartYRef = React.useRef(0);
  const startPosYRef = React.useRef(0);

  // Hitung batas vertikal agar seluruh panel tetap di dalam viewport
  const clampPositionY = React.useCallback(
    (targetY: number) => {
      if (typeof window === "undefined") return targetY;
      const panelHeight = panelRef.current?.offsetHeight ?? (isMinimized ? 96 : 580);
      const maxY = Math.max(MIN_TOP_Y, window.innerHeight - panelHeight - 16);
      return Math.min(Math.max(MIN_TOP_Y, targetY), maxY);
    },
    [isMinimized]
  );

  // Re-validasi posisi ketika ukuran viewport berubah atau mode minimize berubah
  React.useEffect(() => {
    if (!isOpen) return;
    const handleResize = () => {
      const clamped = clampPositionY(positionY);
      if (clamped !== positionY) {
        setPositionY(clamped);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isOpen, positionY, clampPositionY, setPositionY]);

  // Click Outside to Close ketika Mode Tetap OFF
  // Menggunakan pointerdown tanpa stopPropagation/preventDefault agar klik langsung diteruskan ke elemen halaman
  React.useEffect(() => {
    if (!isOpen || isPersistent) return;

    const handlePointerDownOutside = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Abaikan jika klik berada di dalam panel atau komponen pendukungnya
      if (panelRef.current && panelRef.current.contains(target)) {
        return;
      }

      closePanel();
    };

    document.addEventListener("pointerdown", handlePointerDownOutside);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDownOutside);
    };
  }, [isOpen, isPersistent, closePanel]);

  // Pointer-based Drag Interaction (Mouse, Touch, Stylus) 1:1 pada sumbu vertikal
  const handleDragPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPinned) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;

    e.preventDefault(); // Cegah seleksi teks saat mulai drag
    setIsDragging(true);
    dragStartYRef.current = e.clientY;
    startPosYRef.current = positionY;
  };

  React.useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      const deltaY = e.clientY - dragStartYRef.current;
      const nextY = clampPositionY(startPosYRef.current + deltaY);
      setPositionY(nextY);
    };

    const handlePointerEnd = () => {
      setIsDragging(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerEnd);
    window.addEventListener("pointercancel", handlePointerEnd);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerEnd);
      window.removeEventListener("pointercancel", handlePointerEnd);
    };
  }, [isDragging, clampPositionY, setPositionY]);

  if (!isOpen) return null;

  const currentModule =
    UTILITY_MODULES_REGISTRY.find((m) => m.id === activeModuleId) ||
    UTILITY_MODULES_REGISTRY[0];

  const ModuleContent = currentModule.component;

  return (
    <aside
      ref={panelRef}
      data-utility-panel="true"
      aria-label="Modular Floating Utility Panel BILIK"
      style={{ top: `${positionY}px` }}
      className={`fixed right-2 z-40 flex w-[calc(100vw-1rem)] flex-col items-stretch sm:right-4 sm:w-auto sm:items-end ${isDragging ? "select-none cursor-grabbing" : ""
        }`}
    >
      {/* 1. Header Kontrol Atas Panel - Identitas BILIK Navy */}
      <div className="flex items-center gap-2 mb-2.5 px-3.5 py-2 rounded-full bg-[var(--color-navy)] text-white shadow-md border border-white/10 select-none">
        {/* Drag Handle Vertikal Khusus */}
        <div
          role="button"
          tabIndex={isPinned ? -1 : 0}
          onPointerDown={handleDragPointerDown}
          style={{ touchAction: "none" }}
          className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-semibold ${isPinned
            ? "cursor-not-allowed opacity-45 text-white/60"
            : "cursor-grab active:cursor-grabbing hover:bg-white/15 text-white/95 hover:text-white"
            } transition-colors`}
          title={isPinned ? "Posisi terkunci oleh Pin" : "Tekan dan geser untuk memindahkan panel secara vertikal"}
          aria-label={isPinned ? "Posisi terkunci oleh Pin" : "Drag handle untuk memindahkan panel"}
        >
          <GripVertical className="h-4 w-4" />
          <span className="text-[11px] hidden sm:inline tracking-tight">Panel</span>
        </div>

        <div className="h-3.5 w-px bg-white/20" aria-hidden="true" />

        {/* Toggle Mode Tetap (Persistent Mode) */}
        <div className="relative group/persist flex items-center">
          <button
            type="button"
            onClick={() => setIsPersistent(!isPersistent)}
            className={`relative flex items-center h-5 w-10 p-0.5 rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${isPersistent ? "bg-primary-soft" : "bg-white/25"
              }`}
            aria-label={isPersistent ? "Mode Tetap Aktif" : "Mode Tetap Nonaktif"}
            aria-pressed={isPersistent}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transform transition-transform duration-200 motion-reduce:transition-none ${isPersistent ? "translate-x-5" : "translate-x-0"
                }`}
            />
          </button>

          {/* Tooltip Mode Tetap */}
          <div
            role="tooltip"
            className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--color-navy)] px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover/persist:opacity-100 transition-opacity z-50 border border-white/15"
          >
            {isPersistent ? "Mode Tetap Aktif" : "Mode Tetap Nonaktif"}
            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[var(--color-navy)]" />
          </div>
        </div>

        <div className="h-3.5 w-px bg-white/20" aria-hidden="true" />

        {/* Tombol Pin Posisi */}
        <div className="relative group/pin flex items-center">
          <button
            type="button"
            onClick={() => setIsPinned(!isPinned)}
            className={`h-7 w-7 rounded-full flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${isPinned
              ? "bg-white/25 text-white"
              : "text-white/85 hover:text-white hover:bg-white/15"
              }`}
            aria-label={isPinned ? "Lepas Sematan Posisi" : "Sematkan Posisi Panel"}
            aria-pressed={isPinned}
          >
            {isPinned ? <Pin className="h-4 w-4 fill-white" /> : <PinOff className="h-4 w-4" />}
          </button>
          <div
            role="tooltip"
            className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--color-navy)] px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover/pin:opacity-100 transition-opacity z-50 border border-white/15"
          >
            {isPinned ? "Lepas Sematan Posisi" : "Sematkan Posisi Panel"}
            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[var(--color-navy)]" />
          </div>
        </div>

        {/* Tombol Minimize / Restore */}
        <div className="relative group/min flex items-center">
          <button
            type="button"
            onClick={toggleMinimize}
            className="h-7 w-7 rounded-full text-white/85 hover:text-white hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label={isMinimized ? "Pulihkan Ukuran Panel" : "Kecilkan Panel"}
          >
            {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
          </button>
          <div
            role="tooltip"
            className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--color-navy)] px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover/min:opacity-100 transition-opacity z-50 border border-white/15"
          >
            {isMinimized ? "Pulihkan Ukuran Panel" : "Kecilkan Panel"}
            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[var(--color-navy)]" />
          </div>
        </div>

        {/* Tombol Tutup Panel */}
        <div className="relative group/close flex items-center">
          <button
            type="button"
            onClick={closePanel}
            className="h-7 w-7 rounded-full text-white/85 hover:text-red-200 hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label="Tutup Panel"
          >
            <X className="h-4 w-4" />
          </button>
          <div
            role="tooltip"
            className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--color-navy)] px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover/close:opacity-100 transition-opacity z-50 border border-white/15"
          >
            Tutup Panel
            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[var(--color-navy)]" />
          </div>
        </div>
      </div>

      {/* 2. Isi Panel (Kondisi Minimized vs Expanded) */}
      {isMinimized ? (
        /* Floating Launcher Kecil saat Minimized */
        <button
          type="button"
          onClick={toggleMinimize}
          className="flex items-center gap-3 px-4 py-2.5 rounded-full bg-[var(--color-navy)] hover:bg-primary-hover text-white shadow-lg border border-white/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="Klik untuk memulihkan panel"
        >
          <div className="h-7 w-7 rounded-full bg-primary-soft text-[var(--color-navy)] flex items-center justify-center">
            {React.createElement(currentModule.icon, { className: "h-4 w-4" })}
          </div>
          <span className="text-xs font-bold text-white tracking-wide">{currentModule.name}</span>
          <Maximize2 className="h-3.5 w-3.5 text-white/75" />
        </button>
      ) : (
        /* Tampilan Lengkap: Kartu Modul di Kiri + Vertical Pill Toolbar di Kanan (+20% Skala) */
        <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3.5">
          {/* A. Utility Content Area */}
          <div className="w-full min-w-0 transition-all duration-200 motion-reduce:transition-none [&>*]:min-w-0 [&>*]:max-w-full sm:w-auto sm:flex-none">
            <ModuleContent onClose={closePanel} />
          </div>

          {/* B. Vertical Pill-Shaped Toolbar (+20% dari baseline: lebar 64-68px, tinggi 460-528px, rounded-full) */}
          <nav
            aria-label="Navigasi Modul Utilitas"
            className="flex h-auto max-h-[calc(100dvh-250px)] w-full shrink-0 flex-row items-center justify-between overflow-x-auto rounded-2xl border border-border bg-muted/90 px-2 py-2 shadow-lg select-none sm:h-[460px] sm:max-h-[calc(100vh-140px)] sm:w-[68px] sm:flex-col sm:overflow-visible sm:rounded-full sm:px-2 sm:py-5"
          >
            {/* Bagian Atas: Tombol Tutup Panel (Chevron Right) */}
            <div className="relative group/collapse flex items-center shrink-0">
              <button
                type="button"
                onClick={closePanel}
                className="h-10 w-10 sm:h-11 sm:w-11 rounded-full hover:bg-card text-[var(--color-navy)] hover:text-primary flex items-center justify-center transition-colors cursor-pointer border border-transparent hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-label="Tutup Panel Samping"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <div
                role="tooltip"
                className="pointer-events-none absolute right-full mr-3 z-50 whitespace-nowrap rounded-md bg-[var(--color-navy)] px-2.5 py-1 text-[11px] font-medium text-white shadow-md opacity-0 group-hover/collapse:opacity-100 transition-opacity"
              >
                Tutup Panel
              </div>
            </div>

            <div className="my-1 h-7 w-px shrink-0 bg-border sm:h-px sm:w-7" aria-hidden="true" />

            {/* Bagian Tengah: Daftar Ikon Modul Utilitas Vertikal */}
            <div className="flex min-w-0 flex-row items-center justify-center gap-2 overflow-x-auto py-1 no-scrollbar sm:flex-1 sm:flex-col sm:gap-3.5 sm:overflow-y-auto sm:overflow-x-visible">
              {UTILITY_MODULES_REGISTRY.map((module) => {
                const IconComponent = module.icon;
                const isActive = activeModuleId === module.id;

                return (
                  <div key={module.id} className="relative group/mod flex items-center shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveModuleId(module.id)}
                      className={`relative h-11 w-11 sm:h-12 sm:w-12 rounded-full flex items-center justify-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none ${isActive
                        ? "bg-primary text-primary-foreground shadow-md"
                        : "text-[var(--color-navy)]/75 hover:text-[var(--color-navy)] hover:bg-card"
                        }`}
                      aria-label={`Buka modul ${module.name}`}
                      aria-pressed={isActive}
                    >
                      <IconComponent className="h-5 w-5 sm:h-[22px] sm:w-[22px]" />
                      {isActive && (
                        <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-white ring-2 ring-primary" />
                      )}
                    </button>

                    {/* Tooltip Nama Modul di Kiri */}
                    <div
                      role="tooltip"
                      className="pointer-events-none absolute right-full mr-3 z-50 whitespace-nowrap rounded-md bg-[var(--color-navy)] px-2.5 py-1 text-[11px] font-medium text-white shadow-md opacity-0 group-hover/mod:opacity-100 transition-opacity"
                    >
                      <span>{module.name}</span>
                      {!module.isAvailable && (
                        <span className="ml-1.5 text-[10px] text-primary-soft">(Segera Hadir)</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="my-1 h-7 w-px shrink-0 bg-border sm:h-px sm:w-7" aria-hidden="true" />

            {/* Bagian Bawah: Tombol Tambah / Eksplorasi Modul (+) */}
            <div className="relative group/add flex items-center shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveModuleId("kalkulator");
                }}
                className="h-10 w-10 sm:h-11 sm:w-11 rounded-full hover:bg-card text-[var(--color-navy)]/75 hover:text-[var(--color-navy)] flex items-center justify-center transition-colors cursor-pointer border border-transparent hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                title="Eksplorasi Modul Utilitas"
                aria-label="Eksplorasi Modul Utilitas"
              >
                <Plus className="h-5 w-5" />
              </button>
              <div
                role="tooltip"
                className="pointer-events-none absolute right-full mr-3 z-50 whitespace-nowrap rounded-md bg-[var(--color-navy)] px-2.5 py-1 text-[11px] font-medium text-white shadow-md opacity-0 group-hover/add:opacity-100 transition-opacity"
              >
                Eksplorasi Modul
              </div>
            </div>
          </nav>
        </div>
      )}
    </aside>
  );
}
