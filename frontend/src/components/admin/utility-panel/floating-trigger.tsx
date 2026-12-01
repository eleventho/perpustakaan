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
      className="fixed right-0 z-40"
    >
      <button
        type="button"
        onClick={openPanel}
        aria-label="Panel Samping"
        className="group/trigger flex h-14 w-10 items-center justify-start overflow-hidden rounded-l-full border-y border-l border-border bg-card text-[var(--color-navy)] shadow-md transition-[width,background-color,color,box-shadow,border-color] duration-300 ease-out hover:w-[156px] hover:border-[var(--color-navy)] hover:bg-[var(--color-navy)] hover:text-white hover:shadow-lg focus-visible:w-[156px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none cursor-pointer"
      >
        <span className="flex h-14 w-10 shrink-0 items-center justify-center">
          <ChevronLeft className="h-5 w-5 transition-transform duration-300 ease-out group-hover/trigger:-translate-x-0.5 group-focus-visible/trigger:-translate-x-0.5 motion-reduce:transition-none" />
        </span>
        <span className="whitespace-nowrap pr-4 text-xs font-semibold tracking-tight opacity-0 transition-opacity duration-200 delay-75 ease-out group-hover/trigger:opacity-100 group-focus-visible/trigger:opacity-100 motion-reduce:transition-none">
          Panel Samping
        </span>
      </button>
    </div>
  );
}
