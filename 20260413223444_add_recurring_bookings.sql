/*
  # Add Recurring Booking Support

  ## Summary
  Adds recurrence fields to the bookings table so that a booking can be
  marked as recurring and automatically generate future occurrences.

  ## Changes to `bookings` table
  - `is_recurring` (boolean, default false) — whether this booking repeats
  - `recurrence_frequency` (text, nullable) — one of: 'weekly', 'fortnightly', 'every_3_weeks', 'monthly'
  - `recurrence_end_date` (date, nullable) — optional end date for the recurring series
  - `recurrence_parent_id` (uuid, nullable) — references the original/parent booking for generated occurrences

  ## Notes
  - No data is deleted or changed; columns are only added
  - RLS policies remain unchanged (existing policies cover new columns)
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'is_recurring'
  ) THEN
    ALTER TABLE bookings ADD COLUMN is_recurring boolean NOT NULL DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'recurrence_frequency'
  ) THEN
    ALTER TABLE bookings ADD COLUMN recurrence_frequency text CHECK (recurrence_frequency IN ('weekly', 'fortnightly', 'every_3_weeks', 'monthly'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'recurrence_end_date'
  ) THEN
    ALTER TABLE bookings ADD COLUMN recurrence_end_date date;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bookings' AND column_name = 'recurrence_parent_id'
  ) THEN
    ALTER TABLE bookings ADD COLUMN recurrence_parent_id uuid REFERENCES bookings(id) ON DELETE SET NULL;
  END IF;
END $$;
