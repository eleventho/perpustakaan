"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { type UtilityModuleId } from "./types";

interface UtilityPanelContextValue {
  isOpen: boolean;
  isMinimized: boolean;
  isPinned: boolean;
  isPersistent: boolean;
  positionY: number;
  activeModuleId: UtilityModuleId;
  setIsOpen: (open: boolean) => void;
  setIsMinimized: (minimized: boolean) => void;
  setIsPinned: (pinned: boolean) => void;
  setIsPersistent: (persistent: boolean) => void;
  setPositionY: (y: number) => void;
  setActiveModuleId: (id: UtilityModuleId) => void;
  openPanel: () => void;
  closePanel: () => void;
  toggleMinimize: () => void;
}

const UtilityPanelContext = React.createContext<UtilityPanelContextValue | null>(null);

const PREFS_STORAGE_KEY = "bilik_admin_utility_prefs";

interface InitialPrefs {
  isPersistent: boolean;
  isPinned: boolean;
  positionY: number;
  activeModuleId: UtilityModuleId;
  isOpen: boolean;
}

const getInitialPrefs = (): InitialPrefs => {
  if (typeof window === "undefined") {
    return {
      isPersistent: false,
      isPinned: false,
      positionY: 120,
      activeModuleId: "catatan",
      isOpen: false,
    };
  }
  const clampInitialY = (y: number) => {
    const maxY = Math.max(72, window.innerHeight - 590);
    return Math.min(Math.max(72, y), maxY);
  };
  try {
    const stored = localStorage.getItem(PREFS_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return {
        isPersistent: typeof parsed.isPersistent === "boolean" ? parsed.isPersistent : false,
        isPinned: typeof parsed.isPinned === "boolean" ? parsed.isPinned : false,
        positionY: clampInitialY(typeof parsed.positionY === "number" ? parsed.positionY : 120),
        activeModuleId: typeof parsed.activeModuleId === "string" ? parsed.activeModuleId : "catatan",
        isOpen: parsed.isPersistent && parsed.isOpen ? true : false,
      };
    }
  } catch {
    // fallback
  }
  return {
    isPersistent: false,
    isPinned: false,
    positionY: clampInitialY(120),
    activeModuleId: "catatan",
    isOpen: false,
  };
};

export function UtilityPanelProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Initial states dibaca secara sinkron dari localStorage via lazy initializer
  const [initialPrefs] = React.useState<InitialPrefs>(getInitialPrefs);

  const [isOpen, setIsOpen] = React.useState<boolean>(initialPrefs.isOpen);
  const [isMinimized, setIsMinimized] = React.useState<boolean>(false);
  const [isPinned, setIsPinned] = React.useState<boolean>(initialPrefs.isPinned);
  const [isPersistent, setIsPersistent] = React.useState<boolean>(initialPrefs.isPersistent);
  const [positionY, setPositionY] = React.useState<number>(initialPrefs.positionY);
  const [activeModuleId, setActiveModuleId] = React.useState<UtilityModuleId>(initialPrefs.activeModuleId);

  // Penyesuaian state navigasi halaman tanpa cascading render effect (React standard pattern)
  const [prevPathname, setPrevPathname] = React.useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    if (!isPersistent && isOpen) {
      setIsOpen(false);
    }
  }

  // Simpan preferensi ke localStorage saat preferensi berubah
  React.useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({
          isPersistent,
          isPinned,
          positionY,
          activeModuleId,
          isOpen,
        })
      );
    } catch {
      // error handling
    }
  }, [isPersistent, isPinned, positionY, activeModuleId, isOpen]);

  const openPanel = React.useCallback(() => {
    setIsOpen(true);
    setIsMinimized(false);
  }, []);

  const closePanel = React.useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggleMinimize = React.useCallback(() => {
    setIsMinimized((prev) => !prev);
  }, []);

  const value = React.useMemo(
    () => ({
      isOpen,
      isMinimized,
      isPinned,
      isPersistent,
      positionY,
      activeModuleId,
      setIsOpen,
      setIsMinimized,
      setIsPinned,
      setIsPersistent,
      setPositionY,
      setActiveModuleId,
      openPanel,
      closePanel,
      toggleMinimize,
    }),
    [
      isOpen,
      isMinimized,
      isPinned,
      isPersistent,
      positionY,
      activeModuleId,
      openPanel,
      closePanel,
      toggleMinimize,
    ]
  );

  return (
    <UtilityPanelContext.Provider value={value}>
      {children}
    </UtilityPanelContext.Provider>
  );
}

export function useUtilityPanel() {
  const context = React.useContext(UtilityPanelContext);
  if (!context) {
    throw new Error("useUtilityPanel must be used within a UtilityPanelProvider");
  }
  return context;
}
