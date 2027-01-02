"use client";

import * as React from "react";
import {
  olah_tombol_pemindai,
  type KeadaanPemindaiKartu,
} from "@/lib/pemindai-kartu";

const KEADAAN_KOSONG: KeadaanPemindaiKartu = {
  nilai: "",
  waktu_terakhir: 0,
};

interface UseHidReaderOptions {
  enabled: boolean;
  onRead: (value: string) => void | Promise<void>;
}

export function useHidReader({ enabled, onRead }: UseHidReaderOptions) {
  const onReadRef = React.useRef(onRead);
  const readQueueRef = React.useRef<Promise<void>>(Promise.resolve());

  React.useEffect(() => {
    onReadRef.current = onRead;
  }, [onRead]);

  React.useEffect(() => {
    if (!enabled) return;

    let buffer = KEADAAN_KOSONG;
    const reset = () => {
      buffer = KEADAAN_KOSONG;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const sedangMengisiInput =
        target instanceof Element &&
        target.closest(
          "input, textarea, select, [contenteditable='true'], [role='textbox']"
        );
      const menuTerbuka = document.querySelector(
        '[role="menu"], [role="listbox"]'
      );

      if (
        document.visibilityState !== "visible" ||
        !document.hasFocus() ||
        sedangMengisiInput ||
        menuTerbuka ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.isComposing ||
        (event.key === "Enter" && event.keyCode === 229)
      ) {
        reset();
        return;
      }

      const result = olah_tombol_pemindai(buffer, event.key, event.timeStamp);
      buffer = result.buffer;
      if (!result.kode_kartu) return;

      event.preventDefault();
      event.stopPropagation();
      const code = result.kode_kartu;
      readQueueRef.current = readQueueRef.current
        .then(() => onReadRef.current(code))
        .catch((error: unknown) => {
          console.error("Pemrosesan input reader gagal:", error);
        });
    };

    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("visibilitychange", reset);
    window.addEventListener("blur", reset);

    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("visibilitychange", reset);
      window.removeEventListener("blur", reset);
      reset();
    };
  }, [enabled]);
}
