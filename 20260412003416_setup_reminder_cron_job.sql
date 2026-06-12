
/*
  # Setup automated reminder cron job

  Schedules the check-reminders edge function to run every 30 minutes.
  The function checks for bookings with reminder_scheduled_at in the past
  that haven't had their reminder sent yet, and dispatches SMS messages.

  Reminders are set to 11:00am the day before each appointment.
*/

SELECT cron.schedule(
  'send-booking-reminders',
  '*/30 * * * *',
  $$
  SELECT net.http_post(
    url := (SELECT value FROM pg_settings WHERE name = 'app.settings.service_role_key' LIMIT 1),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
