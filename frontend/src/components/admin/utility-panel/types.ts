import * as React from "react";

export type UtilityModuleId = "catatan" | "kalkulator" | "agenda" | "todo";

export interface UtilityModule {
  id: UtilityModuleId;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  component: React.ComponentType<{ onClose?: () => void }>;
  isAvailable: boolean;
  description: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface UtilityPanelState {
  isOpen: boolean;
  isMinimized: boolean;
  isPinned: boolean;
  isPersistent: boolean;
  positionY: number;
  activeModuleId: UtilityModuleId;
}
