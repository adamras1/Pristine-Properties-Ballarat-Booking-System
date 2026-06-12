/*
  # Create settings table for application configuration

  1. New Tables
    - `settings`
      - `id` (uuid, primary key)
      - `key` (text, unique) - setting name/key
      - `value` (text) - setting value
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `settings` table
    - Add policy for anon and authenticated users to read/write settings
      (This is an internal admin app with no multi-tenancy requirements)

  3. Notes
    - Used to store Twilio SMS credentials (account_sid, auth_token, from_number)
    - Edge functions read from this table to send SMS messages
    - Single-row-per-key design for simple key/value config storage
*/

CREATE TABLE IF NOT EXISTS settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read settings"
  ON settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Anon users can read settings"
  ON settings FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Authenticated users can insert settings"
  ON settings FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Anon users can insert settings"
  ON settings FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update settings"
  ON settings FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anon users can update settings"
  ON settings FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

INSERT INTO settings (key, value) VALUES
  ('twilio_account_sid', ''),
  ('twilio_auth_token', ''),
  ('twilio_from_number', '')
ON CONFLICT (key) DO NOTHING;
