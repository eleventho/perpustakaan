"use client";

import * as React from "react";
import { ChevronLeft } from "lucide-react";
import { useUtilityPanel } from "./utility-panel-context";

export function FloatingTrigger() {
  // Ambil isPinned juga jika memang tersedia di context Anda
  const { isOpen, openPanel, positionY, setPositionY, isPinned } = useUtilityPanel();
  const hasDraggedRef = React.useRef(false);

  if (isOpen) return null;

  const handleDragPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    // Jika terkunci oleh Pin, biarkan tombol tetap bisa diklik tapi tidak bisa digeser
    if (isPinned) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    hasDraggedRef.current = false;
    const startY = e.clientY;
    const startPosY = positionY;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaY = moveEvent.clientY - startY;

      if (Math.abs(deltaY) > 5) {
        hasDraggedRef.current = true;
      }

      if (hasDraggedRef.current) {
        const nextY = startPosY + deltaY;
        const minY = -20;
        const maxY = window.innerHeight - 100;
        setPositionY(Math.max(minY, Math.min(nextY, maxY)));
      }
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (hasDraggedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      hasDraggedRef.current = false;
      return;
    }
    openPanel();
  };

  return (
    <div
      style={{ top: `${positionY + 36}px` }}
      className="fixed right-0 z-40 group/trigger select-none"
    >
      <button
        type="button"
        onPointerDown={handleDragPointerDown}
        onClick={handleClick}
        style={{ touchAction: "none" }}
        aria-label="Tampilkan panel samping"
        className={`relative flex h-14 w-10 items-center justify-center overflow-hidden rounded-l-full border-y border-l border-border bg-card text-[var(--color-navy)] shadow-md transition-[width,background-color,color,box-shadow,border-color] duration-300 ease-out hover:w-[60px] hover:border-[var(--color-navy)] hover:bg-[var(--color-navy)] hover:text-white hover:shadow-lg focus-visible:w-[60px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none ${isPinned ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"
          }`}
      >
        <ChevronLeft className="h-5 w-5 shrink-0 transition-transform duration-300 ease-out group-hover/trigger:-translate-x-0.5 group-focus-visible/trigger:-translate-x-0.5 motion-reduce:transition-none pointer-events-none" />
      </button>
      <span
        className="pointer-events-none absolute bottom-full right-0 mb-2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-semibold text-background shadow-md opacity-0 invisible transition-all duration-200 ease-out group-hover/trigger:opacity-100 group-hover/trigger:visible group-focus-within/trigger:opacity-100 group-focus-within/trigger:visible"
      >
        Tampilkan panel samping
      </span>
    </div>
  );
}
