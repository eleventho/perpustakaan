"use client";

import * as React from "react";
import { ChevronLeft } from "lucide-react";
import { useUtilityPanel } from "./utility-panel-context";

export function FloatingTrigger() {
  const { isOpen, openPanel, positionY } = useUtilityPanel();

  if (isOpen) return null;

  return (
    <div
      style={{ top: `${positionY + 36}px` }}
      className="fixed right-0 z-40 group/trigger"
    >
      <button
        type="button"
        onClick={openPanel}
        aria-label="Tampilkan panel samping"
        className="relative flex h-14 w-10 items-center justify-center overflow-hidden rounded-l-full border-y border-l border-border bg-card text-[var(--color-navy)] shadow-md transition-[width,background-color,color,box-shadow,border-color] duration-300 ease-out hover:w-[60px] hover:border-[var(--color-navy)] hover:bg-[var(--color-navy)] hover:text-white hover:shadow-lg focus-visible:w-[60px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none cursor-pointer"
      >
        <ChevronLeft className="h-5 w-5 shrink-0 transition-transform duration-300 ease-out group-hover/trigger:-translate-x-0.5 group-focus-visible/trigger:-translate-x-0.5 motion-reduce:transition-none" />
      </button>
      <span
        className="pointer-events-none absolute bottom-full right-0 mb-2 whitespace-nowrap rounded-md bg-[#343a40] px-2 py-1 text-xs font-semibold text-white shadow-md opacity-0 invisible transition-all duration-200 ease-out group-hover/trigger:opacity-100 group-hover/trigger:visible group-focus-within/trigger:opacity-100 group-focus-within/trigger:visible"
      >
        Tampilkan panel samping
      </span>
    </div>
  );
}
