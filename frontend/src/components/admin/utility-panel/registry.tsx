import * as React from "react";
import { StickyNote, Calculator, Calendar, CheckSquare } from "lucide-react";
import { type UtilityModule } from "./types";
import { NotesModule } from "./notes-module";

// Placeholder untuk modul mendatang (mengikuti identitas visual BILIK & skala +20%)
function ComingSoonModule({ name, description }: { name: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center w-[calc(100vw-100px)] max-w-[384px] sm:w-[432px] sm:max-w-none h-[460px] sm:h-[528px] max-h-[calc(100vh-140px)] rounded-[24px] bg-card border border-border p-8 text-center shadow-lg">
      <div className="h-14 w-14 rounded-2xl bg-primary-soft text-[var(--color-navy)] flex items-center justify-center mb-4">
        <StickyNote className="h-7 w-7" />
      </div>
      <h3 className="text-lg font-bold text-[var(--color-navy)]">{name}</h3>
      <p className="text-xs text-muted-foreground mt-2 max-w-[260px] leading-relaxed">
        {description}
      </p>
      <span className="mt-5 px-3.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary-soft text-primary border border-primary/15">
        Segera Hadir
      </span>
    </div>
  );
}

export const UTILITY_MODULES_REGISTRY: UtilityModule[] = [
  {
    id: "catatan",
    name: "Catatan",
    icon: StickyNote,
    component: NotesModule,
    isAvailable: true,
    description: "Catatan cepat dan pengingat sirkulasi perpustakaan",
  },
  {
    id: "kalkulator",
    name: "Kalkulator",
    icon: Calculator,
    component: () => (
      <ComingSoonModule
        name="Kalkulator Denda & Sirkulasi"
        description="Perhitungan denda keterlambatan, ganti rugi koleksi, dan estimasi waktu sirkulasi"
      />
    ),
    isAvailable: false,
    description: "Kalkulator tarif dan denda sirkulasi",
  },
  {
    id: "agenda",
    name: "Kalender & Agenda",
    icon: Calendar,
    component: () => (
      <ComingSoonModule
        name="Kalender Operasional"
        description="Jadwal hari libur sekolah, tenggat pengembalian massal, dan kegiatan literasi"
      />
    ),
    isAvailable: false,
    description: "Kalender operasional perpustakaan",
  },
  {
    id: "todo",
    name: "To-do List",
    icon: CheckSquare,
    component: () => (
      <ComingSoonModule
        name="Daftar Tugas Pengelola"
        description="Checklist harian tugas admin, shelf-reading, dan verifikasi anggota perpustakaan"
      />
    ),
    isAvailable: false,
    description: "Daftar tugas harian pengelola",
  },
];
