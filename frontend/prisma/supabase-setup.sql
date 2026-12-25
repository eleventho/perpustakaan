-- ============================================================================
-- BILIK — Idempotent Supabase Realtime Setup SQL
-- Catatan: JANGAN jalankan di database production tanpa persetujuan eksplisit.
-- BILIK menggunakan autentikasi sesi custom (bilik_session cookie), bukan
-- Supabase Auth (auth.uid()). Oleh karena itu:
--   1. JANGAN memberikan GRANT SELECT massal ke role anon untuk tabel privat.
--   2. Tabel privat (notifikasi, reservasi, pinjaman, ajuan_perpanjangan, denda)
--      tetap disinkronkan via server-mediated SSE (/api/v1/realtime/stream)
--      yang memvalidasi sesi di server.
--   3. Hanya data katalog publik (buku, eksemplar) yang aman untuk Postgres
--      Changes langsung jika diperlukan.
-- ============================================================================

-- 1. Pastikan publication supabase_realtime ada
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
END
$$;

-- 2. Atur REPLICA IDENTITY FULL hanya pada tabel yang membutuhkan payload lengkap
ALTER TABLE IF EXISTS public.eksemplar REPLICA IDENTITY FULL;
ALTER TABLE IF EXISTS public.reservasi REPLICA IDENTITY FULL;
ALTER TABLE IF EXISTS public.pinjaman REPLICA IDENTITY FULL;
ALTER TABLE IF EXISTS public.ajuan_perpanjangan REPLICA IDENTITY FULL;
ALTER TABLE IF EXISTS public.denda REPLICA IDENTITY FULL;
ALTER TABLE IF EXISTS public.notifikasi REPLICA IDENTITY FULL;

-- 3. Tambahkan tabel ke publication supabase_realtime secara idempotent
DO $$
DECLARE
  tbl text;
  tables_to_add text[] := ARRAY[
    'buku',
    'eksemplar',
    'reservasi',
    'pinjaman',
    'ajuan_perpanjangan',
    'denda',
    'notifikasi'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables_to_add LOOP
    IF EXISTS (
      SELECT 1
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = tbl
    ) AND NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END
$$;

-- 4. Aktifkan RLS pada tabel privat agar tidak dapat dibaca bebas oleh role anon
ALTER TABLE IF EXISTS public.notifikasi ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.reservasi ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.pinjaman ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ajuan_perpanjangan ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.denda ENABLE ROW LEVEL SECURITY;
