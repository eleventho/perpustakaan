# AGENTS.md — BILIK Project Standards, AI Guidelines & Development Authority

This document is the **Primary Source of Truth (P1)** governing all AI coding agents, contributors, and developers working on the **BILIK (Basis Informasi & Literasi Islam Terpadu Kejuruan)** digital library platform for SMK TI BAZMA.

---

## 1. Authority Hierarchy by Domain

When resolving requirements, decisions, or code patterns, follow this strict priority order:

```
P1 — PRIMARY SOURCE OF TRUTH (Absolute Compliance)
  ├── 1. Master Concept Consolidation: docs/01-arsitektur/konsolidasi-bilik.md
  ├── 2. Business Logic: docs/01-arsitektur/aturan-bisnis.md
  ├── 3. Backend Technical Spec: docs/01-arsitektur/spesifikasi-backend.md
  ├── 4. Language & Naming Standard: docs/01-arsitektur/penamaan-dan-bahasa.md
  ├── 5. API Contract: docs/02-api/README.md & docs/02-api/openapi.yaml
  ├── 6. Database Schema: frontend/prisma/schema.prisma & docs/01-arsitektur/panduan-basis-data.md
  ├── 7. Visual Design Specification: docs/03-desain/DESIGN_SYSTEM.md
  ├── 8. Design Tokens & Visual Palette: docs/03-desain/design-tokens.md & frontend/src/app/globals.css
  └── 9. Asset Guidelines: docs/03-desain/aset-gambar.md (Strict 2:3 Book Cover, 1:1 Avatar)

P2 — MANDATORY DEVELOPMENT GUIDELINES (Enforced during Implementation)
  ├── 1. Google Chrome Modern Web Guidance (.agents/skills/modern-web-guidance/SKILL.md)
  ├── 2. Anti-AI-Slop Quality Standards (.agents/skills/antislop/SKILL.md — Mode During)
  ├── 3. Google Material Web M3 (.agents/skills/material-web/SKILL.md)
  └── 4. shadcn/ui Component Architecture (.agents/skills/shadcn-ui/SKILL.md)

P3 — SUPPORTING REFERENCES
  ├── 1. Role Workflow Documentation (docs/01-arsitektur/workflow/*.md)
  └── 2. Domain Glossary (docs/00-konteks/glosarium.md)

P4 — NON-AUTHORITATIVE / IRRELEVANT
  └── Generic AI-generated templates, unvetted boilerplate, or legacy "Booking" terminology.
```

---

## 2. Division of Labor for Skills & Agent Governance

1. **Google Chrome Modern Web Guidance (`.agents/skills/modern-web-guidance/SKILL.md`)**
   - Use native `<dialog>` with `.showModal()`, `::backdrop`, and focus restoration (or Radix UI accessible dialog wrappers).
   - Use semantic `<form>`, proper `<label htmlFor="...">`, and full keyboard accessibility (`Tab`, `Escape`, `Enter`).
   - Core Web Vitals (CWV): Proper `<Image sizes="..." priority />` to eliminate CLS.

2. **Anti-AI-Slop Quality Standards (`.agents/skills/antislop/SKILL.md`)**
   - **Mode Declaration**: Announce `antislop active: during (session override).` before any editing task.
   - **R-02 (Copywriting)**: FORBIDDEN to use the em dash (`—`) in UI copy. Use hyphens `-`, colons `:`, or parentheses. Delete subtitles that merely repeat headings.
   - **R-03 (Mobile Responsiveness)**: Flawless mobile viewport, zero unwanted horizontal overflow, minimum 44px × 44px tap targets.
   - **R-25 (Semantic Color Tokens)**: FORBIDDEN to write arbitrary hex classes (`text-[#132B6D]`, `bg-[#FFFFFF]`). Always consume tokens from `globals.css`.
   - **R-26 (Authentic Interactions)**: No dead buttons or placeholder `onClick={() => {}}`.
   - **R-27 (Efisiensi Informasi & Terminologi Baku)**:
     - UI copy MUST use **"Pengajuan Peminjaman"** and **"Direservasi"** (NEVER `"Booking"` / `"Dibooking"`).
     - Code, Database Enums, and API Payloads MUST be **100% Bahasa Indonesia (`snake_case`)** per `docs/01-arsitektur/penamaan-dan-bahasa.md` (e.g. `direservasi`, `pengajuan`, `kode_reservasi`, `menunggu`, `siap_diambil`, `belum_lunas`). Do NOT mix English enum names like `PENDING` or `ALLOCATED`.
     - FORBIDDEN to place long SOP tutorials on transactional pages.
     - Replace verbose time warnings with concise live countdown (`Batas Pengambilan: HH:MM:SS`).
   - **R-28 (Larangan Teks Status Redundan)**:
     - FORBIDDEN to render useless status labels like `"Akun Aktif"` on the frontend UI. Active status is an internal backend concern; if a user can interact, they are active.

3. **Google Material Web M3 (`.agents/skills/material-web/SKILL.md`)**
   - Surface tints, standard interaction state layers (+8% hover, +10% focus, +12% pressed, 38% disabled), and `cubic-bezier(0.2, 0.0, 0, 1.0)`.

4. **shadcn/ui Architecture (`.agents/skills/shadcn-ui/SKILL.md`)**
   - Reusable primitives live in `frontend/src/components/ui/` using Radix UI + CVA + `cn()`.

---

## 3. Master Design Tokens & Palette (Canonical Specification)

Always use standardized tokens from `frontend/src/app/globals.css`:
- `--primary` (`#132B6D`), `--primary-hover` (`#0F2159`), `--primary-active` (`#0A1840`), `--primary-soft` (`#EBF0FB`), `--color-navy` (`#093A71`)
- `--foreground` (`#0A0A0A`), `--color-heading` (`#0A0A0A`), `--muted-foreground` (`#737373`)
- `--background` (`#FFFFFF`), `--card` (`#FFFFFF`), `--border` (`#E5E5E5`), `--muted` (`#F5F5F5`), `--destructive` (`#E40014`)
- **Font:** Plus Jakarta Sans (`font-sans`).

---

## 4. Media & Asset Handling Standards

1. Book Covers: **2:3** (`aspect-[2/3]`) exclusively via `<BookCover />`.
2. User Avatars: **1:1** (`rounded-full`) exclusively via `<UserAvatar />`.
3. Never use generic SVG placeholders for book covers or avatars.

---

## 5. Quality Gates & Definition of Done

Before completing any code change:
- [ ] Semantic tokens used (zero arbitrary hex in markup).
- [ ] No em dash (`—`) and no `"Booking"` / `"Akun Aktif"` labels in UI copy.
- [ ] Code/DB/API naming follows 100% Bahasa Indonesia (`direservasi`, not `dibooking`).
- [ ] `npm --prefix frontend run typecheck` passes with 0 errors.
- [ ] `npm --prefix frontend run lint` passes with 0 errors.

<!-- antislop:start -->
## antislop
For UI, copy, people, mobile layout, code comments, or a pixel clone from a reference, read these installed skill files directly (use these paths even if a same-named global skill exists):
- Core filter, always on: `antislop`: `.agents/skills/antislop/SKILL.md`
- UI / visual: `antislop-ui`: `.agents/skills/antislop-ui/SKILL.md`
- Copy & text: `antislop-copywriting`: `.agents/skills/antislop-copywriting/SKILL.md`
- People: `antislop-human`: `.agents/skills/antislop-human/SKILL.md`
- Mobile / responsive: `antislop-layoutmobile`: `.agents/skills/antislop-layoutmobile/SKILL.md`
- Code comments: `antislop-code`: `.agents/skills/antislop-code/SKILL.md`
- Pixel clone or measured design spec: `antislop-pixel`: `.agents/skills/antislop-pixel/SKILL.md`
Before starting, follow the core's "Two Usage Modes" section in strict order: explicit session instruction first, then global preference, then ask. A session instruction always wins. For a resolved mode, say `antislop active: <mode> (session override).` or `antislop active: <mode> (global preference).` once before presenting findings or making edits, using the actual mode and source. Acknowledging the user's request without naming the source does not replace this notice.
Only an explicit choice of antislop during or after selects a session mode. A request to review, audit, or avoid file edits does not select a mode; read the global preference in that case. Another skill's mode does not select antislop's mode.
If the mode is unresolved, ask during/after and end the response; wait for the answer before any UI review, planning, or concept. For read-only tasks, put the active-mode notice only at the start of the final answer, never in progress messages. For editing tasks, announce before the first edit and omit it from the final answer.
To update antislop later: `npx antislop-ai --update`, or run `npx antislop-ai` and pick Overwrite them.
<!-- antislop:end -->
