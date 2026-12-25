import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Menguji pasangan warna dari token :root di globals.css, agar checker selalu
 * memeriksa palet yang benar-benar menjadi sumber warna aplikasi.
 */
interface ColorPair {
  name: string;
  color1: string;
  color2: string;
  minRatio: number;
  category: "text" | "ui";
}

function readColorTokens(): Record<string, string> {
  const candidates = [
    resolve(process.cwd(), "src/app/globals.css"),
    resolve(process.cwd(), "frontend/src/app/globals.css"),
  ];
  const cssPath = candidates.find((path) => {
    try {
      readFileSync(path, "utf8");
      return true;
    } catch {
      return false;
    }
  });

  if (!cssPath) {
    throw new Error("Tidak dapat menemukan frontend/src/app/globals.css.");
  }

  const css = readFileSync(cssPath, "utf8");
  const rootBlock = css.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1];
  if (!rootBlock) {
    throw new Error(`Blok :root tidak ditemukan di ${cssPath}.`);
  }

  const tokens: Record<string, string> = {};
  for (const match of rootBlock.matchAll(/--([\w-]+)\s*:\s*(#[\da-fA-F]{6})\s*;/g)) {
    tokens[match[1]] = match[2].toUpperCase();
  }
  return tokens;
}

function getToken(tokens: Record<string, string>, name: string): string {
  const value = tokens[name];
  if (!value) throw new Error(`Token --${name} tidak ditemukan atau bukan hex 6 digit.`);
  return value;
}

function hexToRgb(hex: string): [number, number, number] {
  const cleanHex = hex.replace("#", "").trim();
  return [0, 2, 4].map((offset) => parseInt(cleanHex.substring(offset, offset + 2), 16)) as [number, number, number];
}

function getLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((val) => {
    const srgb = val / 255;
    return srgb <= 0.04045
      ? srgb / 12.92
      : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getContrastRatio(hex1: string, hex2: string): number {
  const lum1 = getLuminance(hexToRgb(hex1));
  const lum2 = getLuminance(hexToRgb(hex2));
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

function getColorPairs(tokens: Record<string, string>): ColorPair[] {
  const tokenPair = (
    name: string,
    foreground: string,
    background: string,
    minRatio = 4.5,
    category: ColorPair["category"] = "text"
  ): ColorPair => ({
    name,
    color1: getToken(tokens, foreground),
    color2: getToken(tokens, background),
    minRatio,
    category,
  });

  return [
    tokenPair("Foreground pada Background", "foreground", "background"),
    tokenPair("Card Foreground pada Card", "card-foreground", "card"),
    tokenPair("Muted Foreground pada Muted", "muted-foreground", "muted"),
    tokenPair("Primary Foreground pada Primary", "primary-foreground", "primary"),
    tokenPair("Primary Soft Foreground pada Primary Soft", "primary-soft-foreground", "primary-soft"),
    tokenPair("Success Foreground pada Success Background", "success-fg", "success-bg"),
    tokenPair("Warning Foreground pada Warning Background", "warning-fg", "warning-bg"),
    tokenPair("Danger Foreground pada Danger Background", "danger-fg", "danger-bg"),
    tokenPair("Destructive Foreground pada Destructive", "destructive-foreground", "destructive"),
    tokenPair("Input Border pada Background", "input", "background", 3.0, "ui"),
    tokenPair("Border pada Background", "border", "background", 3.0, "ui"),
    tokenPair("Focus Ring pada Background", "ring", "background", 3.0, "ui"),
  ];
}

function main() {
  const colorPairs = getColorPairs(readColorTokens());
  console.log("=================================================");
  console.log("   UJI KONTRAS TOKEN AKTUAL WCAG 2.1 (AA)");
  console.log("   Sumber: frontend/src/app/globals.css (:root)");
  console.log("=================================================\n");

  let failures = 0;

  for (const pair of colorPairs) {
    const ratio = getContrastRatio(pair.color1, pair.color2);
    const passed = ratio >= pair.minRatio;
    const formattedRatio = ratio.toFixed(2) + ":1";
    const status = passed ? "[LULUS]" : "[GAGAL]";

    console.log(
      `${status} [${pair.category.toUpperCase()}] ${pair.name}\n` +
        `        Warna: ${pair.color1} vs ${pair.color2}\n` +
        `        Hasil: ${formattedRatio} (Ambang batas min: ${pair.minRatio}:1)\n`
    );

    if (!passed) failures++;
  }

  console.log("-------------------------------------------------");
  if (failures === 0) {
    console.log("SEMUA PASANGAN TOKEN YANG DIPERIKSA LULUS WCAG 2.1 AA!");
    console.log("-------------------------------------------------");
    process.exit(0);
  } else {
    console.error(`TERDAPAT ${failures} PASANGAN TOKEN GAGAL AMBANG BATAS!`);
    console.log("-------------------------------------------------");
    process.exit(1);
  }
}

main();
