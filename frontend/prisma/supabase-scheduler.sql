-- Jalankan di Supabase SQL Editor setelah Vault berisi secret bernama
-- bilik_cron_secret yang sama dengan CRON_SECRET di Vercel Production.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM vault.decrypted_secrets
    WHERE name = 'bilik_cron_secret'
      AND length(decrypted_secret) >= 16
  ) THEN
    RAISE EXCEPTION 'Vault harus memiliki secret bilik_cron_secret minimal 16 karakter.';
  END IF;
END
$$;

DO $$
DECLARE
  job_id bigint;
BEGIN
  FOR job_id IN
    SELECT jobid
    FROM cron.job
    WHERE jobname IN (
      'bilik-pemrosesan-sirkulasi',
      'bilik-pengingat-pengajuan',
      'bilik-bersihkan-riwayat-job'
    )
  LOOP
    PERFORM cron.unschedule(job_id);
  END LOOP;
END
$$;

SELECT cron.schedule(
  'bilik-pemrosesan-sirkulasi',
  '* * * * *',
  $job$
    SELECT net.http_post(
      url := 'https://bilik-testing.vercel.app/api/v1/cron/harian',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret
          FROM vault.decrypted_secrets
          WHERE name = 'bilik_cron_secret'
        )
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  $job$
);

SELECT cron.schedule(
  'bilik-pengingat-pengajuan',
  '* * * * *',
  $job$
    SELECT net.http_post(
      url := 'https://bilik-testing.vercel.app/api/v1/cron/pengingat-reservasi',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret
          FROM vault.decrypted_secrets
          WHERE name = 'bilik_cron_secret'
        )
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  $job$
);

SELECT cron.schedule(
  'bilik-bersihkan-riwayat-job',
  '0 17 * * *',
  $job$
    DELETE FROM cron.job_run_details
    WHERE end_time < now() - interval '14 days';
  $job$
);
