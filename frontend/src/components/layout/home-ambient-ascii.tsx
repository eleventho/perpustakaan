"use client";

import { AmbientAsciiBackground } from "@/components/layout/ambient-ascii-background";
import { usePreferensiAscii } from "@/lib/ambient-ascii-setting";

export function HomeAmbientAscii() {
  const { enabled } = usePreferensiAscii();
  if (!enabled) return null;
  return <AmbientAsciiBackground />;
}
