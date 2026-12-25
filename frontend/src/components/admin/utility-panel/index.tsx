"use client";

import * as React from "react";
import { UtilityPanelProvider } from "./utility-panel-context";
import { FloatingTrigger } from "./floating-trigger";
import { FloatingPanel } from "./floating-panel";

export function AdminFloatingUtility() {
  return (
    <UtilityPanelProvider>
      <FloatingTrigger />
      <FloatingPanel />
    </UtilityPanelProvider>
  );
}

export * from "./types";
export * from "./registry";
export * from "./utility-panel-context";
