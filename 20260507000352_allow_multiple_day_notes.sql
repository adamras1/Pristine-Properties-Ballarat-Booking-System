/*
  # Allow multiple notes per day

  ## Summary
  Removes the UNIQUE constraint on `note_date` so multiple notes can be stored
  for the same calendar day. The `id` primary key is used to identify individual
  notes. Existing notes are preserved unchanged.

  ## Changes
  - `day_notes` table: drop UNIQUE constraint on `note_date`
  - No data is removed — all existing notes remain intact
*/

DO $$
BEGIN
  -- Drop the unique constraint on note_date if it exists
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'day_notes'
      AND constraint_type = 'UNIQUE'
      AND constraint_name = 'day_notes_note_date_key'
  ) THEN
    ALTER TABLE day_notes DROP CONSTRAINT day_notes_note_date_key;
  END IF;
END $$;
