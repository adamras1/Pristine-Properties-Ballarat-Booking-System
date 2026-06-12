
/*
  # Fix reminder cron job with correct edge function URL

  Updates the cron schedule to correctly call the check-reminders edge function
  using pg_net HTTP calls every 30 minutes.
*/

SELECT cron.unschedule('send-booking-reminders');

SELECT cron.schedule(
  'send-booking-reminders',
  '*/30 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://lbkcmbqmemvetciqgmbx.supabase.co/functions/v1/check-reminders',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
