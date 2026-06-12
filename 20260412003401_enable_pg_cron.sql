
/*
  # Enable pg_cron extension for scheduled tasks

  Enables the pg_cron extension which allows scheduling of periodic jobs.
  This is required to automatically trigger the reminder SMS at 11am daily.
*/

CREATE EXTENSION IF NOT EXISTS pg_cron;
