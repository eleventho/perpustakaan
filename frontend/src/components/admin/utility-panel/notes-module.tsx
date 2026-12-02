"use client";

import * as React from "react";
import { Plus, Trash2, FileText } from "lucide-react";
import { type NoteItem } from "./types";

export function NotesModule() {
  const [notes, setNotes] = React.useState<NoteItem[]>([]);
  const [activeNoteId, setActiveNoteId] = React.useState<string>("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [savedStatus, setSavedStatus] = React.useState<"saved" | "saving">("saved");
  const saveTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  const loadNotes = React.useCallback(async () => {
    try {
      const res = await fetch("/api/v1/admin/catatan", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      const list: NoteItem[] = Array.isArray(json.data) ? json.data : [];

      if (list.length === 0) {
        const createRes = await fetch("/api/v1/admin/catatan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ judul: "Catatan 1", isi: "" }),
        });
        if (createRes.ok) {
          const created = await createRes.json();
          if (created?.data) {
            setNotes([created.data]);
            setActiveNoteId(created.data.id);
          }
        }
      } else {
        setNotes(list);
        setActiveNoteId((prev) => (list.some((n) => n.id === prev) ? prev : list[0].id));
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadNotes();
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [loadNotes]);

  const activeNote = notes.find((n) => n.id === activeNoteId) || notes[0];

  const handleUpdateContent = (field: "title" | "content", value: string) => {
    if (!activeNote) return;
    setSavedStatus("saving");
    const noteId = activeNote.id;
    const updatedTitle = field === "title" ? value : activeNote.title;
    const updatedContent = field === "content" ? value : activeNote.content;

    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? {
            ...n,
            [field]: value,
            updatedAt: new Date().toISOString(),
          }
          : n
      )
    );

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/v1/admin/catatan", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: noteId,
            judul: updatedTitle,
            isi: updatedContent,
          }),
        });
        if (res.ok) {
          setSavedStatus("saved");
        }
      } catch {
        // tetap tampilkan status tanpa crash
      }
    }, 500);
  };

  const handleCreateNote = async () => {
    const res = await fetch("/api/v1/admin/catatan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        judul: `Catatan Baru #${notes.length + 1}`,
        isi: "",
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.data) {
        setNotes((prev) => [json.data, ...prev]);
        setActiveNoteId(json.data.id);
      }
    }
  };

  const handleDeleteNote = async (id: string) => {
    if (!id) return;
    if (notes.length <= 1) {
      handleUpdateContent("title", "Catatan Baru");
      handleUpdateContent("content", "");
      return;
    }
    const res = await fetch(`/api/v1/admin/catatan?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const remaining = notes.filter((n) => n.id !== id);
      setNotes(remaining);
      setActiveNoteId(remaining[0]?.id || "");
    }
  };

  return (
    <div className="flex flex-col w-[calc(100vw-100px)] max-w-[384px] sm:w-[432px] sm:max-w-none h-[460px] sm:h-[528px] max-h-[calc(100vh-140px)] rounded-[24px] bg-card border border-border shadow-lg overflow-hidden text-foreground transition-all motion-reduce:transition-none">
      {/* Header Kartu Catatan */}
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

          <button
            type="button"
            onClick={handleCreateNote}
            className="h-7 w-7 rounded-lg hover:bg-primary-soft text-[var(--color-navy)] hover:text-primary flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            title="Tambah Catatan Baru"
            aria-label="Tambah Catatan Baru"
          >
            <Plus className="h-4 w-4" />
          </button>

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

      {isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : (
        <>
          {notes.length > 1 && (
            <div className="px-5 py-2 bg-muted/40 border-b border-border flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
              {notes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setActiveNoteId(n.id)}
                  className={`shrink-0 text-xs font-medium px-3 py-1 rounded-lg transition-all truncate max-w-[140px] cursor-pointer ${n.id === activeNote?.id
                      ? "bg-card text-[var(--color-navy)] font-bold shadow-2xs border border-border"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                >
                  {n.title || "Tanpa Judul"}
                </button>
              ))}
            </div>
          )}

          <div className="px-5 pt-3.5 pb-1.5 bg-card shrink-0">
            <input
              type="text"
              value={activeNote?.title || ""}
              onChange={(e) => handleUpdateContent("title", e.target.value)}
              placeholder="Judul Catatan..."
              className="w-full bg-transparent font-bold text-[15px] text-[var(--color-navy)] placeholder:text-muted-foreground/60 focus:outline-none"
            />
          </div>

          <div className="relative flex-1 px-5 py-2 bg-card overflow-hidden">
            <textarea
              value={activeNote?.content || ""}
              onChange={(e) => handleUpdateContent("content", e.target.value)}
              placeholder="Tulis catatan pribadi admin..."
              className="w-full h-full bg-transparent resize-none text-[13px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-0 leading-[32px] font-sans selection:bg-primary-soft overflow-y-auto"
              style={{
                lineHeight: "32px",
                backgroundImage: "linear-gradient(transparent, transparent 31px, var(--border) 32px)",
                backgroundSize: "100% 32px",
                backgroundAttachment: "local",
              }}
            />
          </div>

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
        </>
      )}
    </div>
  );
}
