"use client";

import * as React from "react";

const ASCII_CFG = {
  src: "/images/ambient/creation-of-adam-bazma.png",
  chars: "@#$X+x=:-. ",
  rgb: "19, 43, 109",
  minA: 0.14,
  maxA: 0.82,
  baseCellW: 5.5,
  baseCellH: 8.5,
  maxGridCells: 18000,
  thresh: 0.78,
  contrast: 1.25,
  edge: 0.3,
  flow: 2.2,
  swayX: 2.5,
  swayY: 3.5,
  pulse: 3.2,
  cropT: 0.24,
  cropH: 0.56,
} as const;

const ATLAS_W = 16;
const ATLAS_H = 24;
const ALPHA_LEVELS = 16;

interface AmbientAsciiBackgroundProps {
  variant?: "fixed" | "contained";
}

export function AmbientAsciiBackground({ variant = "fixed" }: AmbientAsciiBackgroundProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d", { alpha: false });
    const offCanvas = document.createElement("canvas");
    const offCtx = offCanvas.getContext("2d", { willReadFrequently: true });
    const atlasCanvas = document.createElement("canvas");
    const atlasCtx = atlasCanvas.getContext("2d");

    if (!ctx || !offCtx || !atlasCtx) return;

    // Bangun Sprite Atlas karakter untuk kecepatan render maksimal
    const chars = ASCII_CFG.chars;
    atlasCanvas.width = chars.length * ATLAS_W;
    atlasCanvas.height = ALPHA_LEVELS * ATLAS_H;
    atlasCtx.font = `700 ${ATLAS_H - 4}px "Courier New", Consolas, monospace`;
    atlasCtx.textBaseline = "top";
    atlasCtx.textAlign = "center";

    for (let a = 0; a < ALPHA_LEVELS; a++) {
      const norm = a / (ALPHA_LEVELS - 1);
      const alpha = (
        ASCII_CFG.minA +
        Math.pow(norm, 1.25) * (ASCII_CFG.maxA - ASCII_CFG.minA)
      ).toFixed(3);
      atlasCtx.fillStyle = `rgba(${ASCII_CFG.rgb}, ${alpha})`;
      for (let c = 0; c < chars.length; c++) {
        if (chars[c] !== " ") {
          atlasCtx.fillText(chars[c], c * ATLAS_W + ATLAS_W * 0.5, a * ATLAS_H + 2);
        }
      }
    }

    let cols = 0;
    let rows = 0;
    let cW: number = ASCII_CFG.baseCellW;
    let cH: number = ASCII_CFG.baseCellH;
    let activeCount = 0;
    let cellI = new Uint16Array(0);
    let cellJ = new Uint16Array(0);
    let cellBase = new Float32Array(0);
    let cellDist = new Float32Array(0);
    let loaded = false;
    let disposed = false;
    let rafId = 0;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.src = ASCII_CFG.src;

    const buildGrid = () => {
      if (!loaded || !cols || !rows || disposed) return;
      offCanvas.width = cols;
      offCanvas.height = rows;
      offCtx.fillStyle = "#FFFFFF";
      offCtx.fillRect(0, 0, cols, rows);

      const srcY = img.height * ASCII_CFG.cropT;
      const srcH = img.height * ASCII_CFG.cropH;
      const srcAspect = img.width / srcH;
      const gridAspect = (cols * cW) / (rows * cH);

      let drawX = 0;
      let drawY = srcY;
      let drawW = img.width;
      let drawH = srcH;

      if (gridAspect > srcAspect) {
        drawH = img.width / gridAspect;
        drawY = srcY + (srcH - drawH) * 0.5;
      } else {
        drawW = srcH * gridAspect;
        drawX = (img.width - drawW) * 0.5;
      }

      offCtx.drawImage(img, drawX, drawY, drawW, drawH, 0, 0, cols, rows);

      const d = offCtx.getImageData(0, 0, cols, rows).data;
      const lum = new Float32Array(cols * rows);
      for (let i = 0; i < lum.length; i++) {
        const k = i * 4;
        const a = d[k + 3] / 255;
        const r = d[k] * a + 255 * (1 - a);
        const g = d[k + 1] * a + 255 * (1 - a);
        const b = d[k + 2] * a + 255 * (1 - a);
        lum[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      }

      const tempGrid = new Float32Array(cols * rows);
      let count = 0;

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const l = lum[i];
          if (l > ASCII_CFG.thresh) continue;
          let dark = ((ASCII_CFG.thresh - l) / (ASCII_CFG.thresh - 0.18)) * ASCII_CFG.contrast;
          if (x < cols - 1 && y < rows - 1) {
            dark +=
              (Math.abs(l - lum[i + 1]) + Math.abs(l - lum[i + cols])) * ASCII_CFG.edge * 2.2;
          }
          dark = Math.pow(Math.min(1, Math.max(0, dark)), 1.15);
          if (dark > 0.025) {
            tempGrid[i] = dark;
            count++;
          }
        }
      }

      const w = container.clientWidth;
      const h = container.clientHeight;
      const cx = w * 0.49;
      const cy = h * 0.52;

      activeCount = count;
      cellI = new Uint16Array(count);
      cellJ = new Uint16Array(count);
      cellBase = new Float32Array(count);
      cellDist = new Float32Array(count);

      let ptrIdx = 0;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const val = tempGrid[y * cols + x];
          if (val > 0) {
            cellI[ptrIdx] = x;
            cellJ[ptrIdx] = y;
            cellBase[ptrIdx] = val;
            cellDist[ptrIdx] = Math.hypot(x * cW - cx, y * cH - cy);
            ptrIdx++;
          }
        }
      }
    };

    const updateResolution = () => {
      if (disposed) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const idealCols = Math.floor(w / ASCII_CFG.baseCellW);
      const idealRows = Math.floor(h / ASCII_CFG.baseCellH);
      const totalIdeal = idealCols * idealRows;

      if (totalIdeal > ASCII_CFG.maxGridCells) {
        const ratio = Math.sqrt(totalIdeal / ASCII_CFG.maxGridCells);
        cW = ASCII_CFG.baseCellW * ratio;
        cH = ASCII_CFG.baseCellH * ratio;
      } else {
        cW = ASCII_CFG.baseCellW;
        cH = ASCII_CFG.baseCellH;
      }

      cols = Math.floor(w / cW);
      rows = Math.floor(h / cH);

      if (loaded) buildGrid();
    };

    img.onload = () => {
      loaded = true;
      buildGrid();
      if (prefersReducedMotion) {
        render(0);
      }
    };

    const ro = new ResizeObserver(() => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(updateResolution, 60);
    });
    ro.observe(container);
    updateResolution();

    function render(now: number) {
      if (disposed || !container || !ctx) return;
      const t = prefersReducedMotion ? 0 : now * 0.001;
      const w = container.clientWidth;
      const h = container.clientHeight;

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, w, h);

      if (loaded && activeCount > 0) {
        const charMax = ASCII_CFG.chars.length - 1;
        const alphaMax = ALPHA_LEVELS - 1;

        const scaleW = w / 1280;
        const fX = 0.06 / Math.max(0.25, scaleW);
        const fY = 0.09 / Math.max(0.25, h / 376);
        const rFreq = 0.035 / Math.max(0.25, scaleW);
        const gRad = w * 0.13;
        const swayX = ASCII_CFG.swayX * Math.max(0.6, scaleW);
        const swayY = ASCII_CFG.swayY * Math.max(0.6, scaleW);
        const pulseBeat = Math.sin(t * 4.5) * 0.12 + 0.12;

        for (let n = 0; n < activeCount; n++) {
          const i = cellI[n];
          const j = cellJ[n];
          const base = cellBase[n];
          const dCenter = cellDist[n];

          const phase = i * fX - t * ASCII_CFG.flow + Math.sin(j * fY + t * 1.1);
          const ox = prefersReducedMotion ? 0 : Math.cos(phase) * swayX;
          const oy = prefersReducedMotion ? 0 : Math.sin(phase) * swayY;

          const rPulse = prefersReducedMotion ? 0 : Math.sin(dCenter * rFreq - t * ASCII_CFG.pulse) * 0.14;
          const cGlow = dCenter < gRad ? (1 - dCenter / gRad) * pulseBeat : 0;

          const dark = Math.max(
            0.03,
            Math.min(0.99, base + Math.sin(phase * 1.5) * 0.08 + rPulse + cGlow)
          );
          const cIdx = Math.floor((1 - dark) * charMax);

          if (cIdx < charMax) {
            const aIdx = Math.floor(dark * alphaMax);
            ctx.drawImage(
              atlasCanvas,
              cIdx * ATLAS_W,
              aIdx * ATLAS_H,
              ATLAS_W,
              ATLAS_H,
              i * cW + ox,
              j * cH + oy,
              cW * 1.25,
              cH * 1.15
            );
          }
        }
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    }

    rafId = requestAnimationFrame(render);

    return () => {
      disposed = true;
      if (resizeTimer) clearTimeout(resizeTimer);
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const isContained = variant === "contained";

  return (
    <div
      aria-hidden="true"
      className={
        isContained
          ? "pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden bg-background"
          : "pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden bg-background"
      }
    >
      {/* Lapisan 2: Animated ASCII Art */}
      <div
        ref={containerRef}
        className={
          isContained
            ? "relative h-full w-full opacity-75 overflow-hidden"
            : "relative w-full aspect-[3.4/1] min-h-[220px] opacity-75 overflow-hidden"
        }
      >
        <canvas ref={canvasRef} className="block h-full w-full" />
        {/* Masking gradient atas & bawah agar menyatu dengan latar putih */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[22%] bg-gradient-to-b from-background via-background/40 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-t from-background via-background/40 to-transparent" />
      </div>

      {/* Lapisan 3: Veil glassmorphism tipis + blur agar teks & konten tetap terbaca tajam */}
      <div
        className={
          isContained
            ? "pointer-events-none absolute inset-0 bg-white/55 backdrop-blur-[2px]"
            : "pointer-events-none absolute inset-0 bg-white/60 backdrop-blur-[3px]"
        }
      />
    </div>
  );
}
