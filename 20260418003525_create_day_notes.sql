/*
  # Create day_notes table

  ## Summary
  Adds a table to store notes for specific calendar dates.

  ## New Tables
  - `day_notes`
    - `id` (uuid, primary key)
    - `note_date` (date, unique) - the calendar date this note belongs to
    - `content` (text) - the note content
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ## Security
  - RLS enabled
  - Anon users can read, insert, update, and delete (single-user app pattern matching existing tables)
*/

CREATE TABLE IF NOT EXISTS day_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  note_date date NOT NULL UNIQUE,
  content text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE day_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can select day_notes"
  ON day_notes FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Anon can insert day_notes"
  ON day_notes FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Anon can update day_notes"
  ON day_notes FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anon can delete day_notes"
  ON day_notes FOR DELETE
  TO anon
  USING (true);
