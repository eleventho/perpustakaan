"use client";

import * as React from "react";
import { Plus, Trash2, FileText } from "lucide-react";
import { type NoteItem } from "./types";

const STORAGE_KEY = "bilik_admin_notes_v1";

const DEFAULT_NOTES: NoteItem[] = [
  {
    id: "note-1",
    title: "Catatan Sirkulasi Hari Ini",
    content: "1. Periksa pengembalian buku Laskar Pelangi oleh kelas XII SIJA 1\n2. Rekap denda keterlambatan buku paket pekan lalu\n3. Koordinasi stock opname rak 813",
    updatedAt: new Date().toISOString(),
  },
];

export function NotesModule() {
  const [notes, setNotes] = React.useState<NoteItem[]>(() => {
    if (typeof window === "undefined") return DEFAULT_NOTES;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return DEFAULT_NOTES;
  });

  const [activeNoteId, setActiveNoteId] = React.useState<string>(() => {
    return notes[0]?.id || "note-1";
  });

  const [savedStatus, setSavedStatus] = React.useState<"saved" | "saving">("saved");
  const saveTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  const activeNote = notes.find((n) => n.id === activeNoteId) || notes[0];

  // Simpan ke localStorage saat `notes` berubah
  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // localStorage error handling
    }
  }, [notes]);

  // Handler update judul & isi
  const handleUpdateContent = (field: "title" | "content", value: string) => {
    if (!activeNote) return;
    setSavedStatus("saving");

    setNotes((prev) =>
      prev.map((n) =>
        n.id === activeNote.id
          ? {
              ...n,
              [field]: value,
              updatedAt: new Date().toISOString(),
            }
          : n
      )
    );

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      setSavedStatus("saved");
    }, 600);
  };

  // Handler tambah catatan baru
  const handleCreateNote = () => {
    const newNote: NoteItem = {
      id: `note-${Date.now()}`,
      title: `Catatan Baru #${notes.length + 1}`,
      content: "",
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => [newNote, ...prev]);
    setActiveNoteId(newNote.id);
  };

  // Handler hapus catatan aktif
  const handleDeleteNote = (id: string) => {
    if (notes.length <= 1) {
      setNotes([
        {
          id: `note-${Date.now()}`,
          title: "Catatan Baru",
          content: "",
          updatedAt: new Date().toISOString(),
        },
      ]);
      return;
    }
    const remaining = notes.filter((n) => n.id !== id);
    setNotes(remaining);
    setActiveNoteId(remaining[0].id);
  };

  return (
    <div className="flex flex-col w-[calc(100vw-100px)] max-w-[384px] sm:w-[432px] sm:max-w-none h-[460px] sm:h-[528px] max-h-[calc(100vh-140px)] rounded-[24px] bg-card border border-border shadow-lg overflow-hidden text-foreground transition-all motion-reduce:transition-none">
      {/* Header Kartu Catatan - Identitas BILIK (Surface Netral & Navy) */}
      <div className="flex items-center justify-between px-5 py-3.5 bg-muted/60 border-b border-border shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-lg bg-primary-soft flex items-center justify-center text-[var(--color-navy)]">
            <FileText className="h-4 w-4" />
          </div>
          <span className="text-[15px] font-bold text-[var(--color-navy)] tracking-tight">
            Catatan
          </span>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary-soft text-primary border border-primary/15">
            {notes.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Status Tersimpan - Indikator Subtil */}
          <div className="flex items-center gap-1.5 text-[11px] font-medium mr-2">
            {savedStatus === "saved" ? (
              <>
                <span className="h-2 w-2 rounded-full bg-[var(--accent-lime)]" />
                <span className="text-primary font-semibold">Tersimpan</span>
              </>
            ) : (
              <span className="text-muted-foreground">Menyimpan...</span>
            )}
          </div>

          {/* Tombol Buat Catatan Baru */}
          <button
            type="button"
            onClick={handleCreateNote}
            className="h-7 w-7 rounded-lg hover:bg-primary-soft text-[var(--color-navy)] hover:text-primary flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            title="Tambah Catatan Baru"
            aria-label="Tambah Catatan Baru"
          >
            <Plus className="h-4 w-4" />
          </button>

          {/* Tombol Hapus Catatan */}
          <button
            type="button"
            onClick={() => handleDeleteNote(activeNote?.id || "")}
            className="h-7 w-7 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
            title="Hapus Catatan Ini"
            aria-label="Hapus Catatan Ini"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Selector Catatan (jika lebih dari 1 catatan) */}
      {notes.length > 1 && (
        <div className="px-5 py-2 bg-muted/40 border-b border-border flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          {notes.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setActiveNoteId(n.id)}
              className={`shrink-0 text-xs font-medium px-3 py-1 rounded-lg transition-all truncate max-w-[140px] cursor-pointer ${
                n.id === activeNote?.id
                  ? "bg-card text-[var(--color-navy)] font-bold shadow-2xs border border-border"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {n.title || "Tanpa Judul"}
            </button>
          ))}
        </div>
      )}

      {/* Input Judul Catatan */}
      <div className="px-5 pt-3.5 pb-1.5 bg-card shrink-0">
        <input
          type="text"
          value={activeNote?.title || ""}
          onChange={(e) => handleUpdateContent("title", e.target.value)}
          placeholder="Judul Catatan..."
          className="w-full bg-transparent font-bold text-[15px] text-[var(--color-navy)] placeholder:text-muted-foreground/60 focus:outline-none"
        />
      </div>

      {/* Lembar Catatan Bergaris (Abu-Abu Lembut) */}
      <div className="relative flex-1 px-5 py-2 bg-card overflow-hidden">
        <textarea
          value={activeNote?.content || ""}
          onChange={(e) => handleUpdateContent("content", e.target.value)}
          placeholder="Tulis catatan administrasi, pengingat sirkulasi, atau to-do di sini..."
          className="w-full h-full bg-transparent resize-none text-[13px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-0 leading-[32px] font-sans selection:bg-primary-soft overflow-y-auto"
          style={{
            lineHeight: "32px",
            backgroundImage: "linear-gradient(transparent, transparent 31px, var(--border) 32px)",
            backgroundSize: "100% 32px",
            backgroundAttachment: "local",
          }}
        />
      </div>

      {/* Footer Info Waktu Update */}
      <div className="px-5 py-2.5 border-t border-border bg-muted/60 flex items-center justify-between text-[11px] text-muted-foreground shrink-0">
        <span>Karakter: {(activeNote?.content || "").length}</span>
        <span>
          Diperbarui:{" "}
          {activeNote?.updatedAt
            ? new Date(activeNote.updatedAt).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "-"}
        </span>
      </div>
    </div>
  );
}
