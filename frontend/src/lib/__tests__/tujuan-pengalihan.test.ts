import { describe, expect, it } from "vitest";
import { tentukanTujuanLokal } from "../tujuan-pengalihan";

describe("tentukanTujuanLokal", () => {
  it("preserves local paths, queries, and fragments", () => {
    expect(tentukanTujuanLokal("/admin?tab=pengguna#daftar")).toBe(
      "/admin?tab=pengguna#daftar"
    );
  });

  it.each([
    "https://attacker.example",
    "//attacker.example",
    "/\\attacker.example",
    "javascript:alert(1)",
    null,
  ])("falls back to the home page for unsafe target %s", (nilai) => {
    expect(tentukanTujuanLokal(nilai)).toBe("/");
  });
});
