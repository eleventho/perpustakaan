"use client";

import * as React from "react";

export const AMBIENT_ASCII_KEY = "bilik.animasi_ascii_beranda";
export const AMBIENT_ASCII_EVENT = "bilik:animasi-ascii-beranda";

export function bacaPreferensiAscii(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(AMBIENT_ASCII_KEY) === "on";
}

export function simpanPreferensiAscii(enabled: boolean) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AMBIENT_ASCII_KEY, enabled ? "on" : "off");
  window.dispatchEvent(new CustomEvent(AMBIENT_ASCII_EVENT, { detail: enabled }));
}

export function usePreferensiAscii() {
  const [enabled, setEnabled] = React.useState(false);

  React.useEffect(() => {
    const sync = () => setEnabled(bacaPreferensiAscii());
    sync();
    window.addEventListener(AMBIENT_ASCII_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AMBIENT_ASCII_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setPreferensi = React.useCallback((next: boolean) => {
    simpanPreferensiAscii(next);
    setEnabled(next);
  }, []);

  return { enabled, setEnabled: setPreferensi };
}
