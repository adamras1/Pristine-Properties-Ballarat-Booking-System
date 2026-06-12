
/*
  # Pristine Properties Ballarat - Booking System

  ## Overview
  Full booking management system for staff to book customers into services.

  ## New Tables

  ### customers
  - id (uuid, PK)
  - first_name, last_name (text)
  - phone (text) - used for SMS notifications
  - email (text, optional)
  - address (text, optional)
  - notes (text) - internal staff notes
  - created_at

  ### services
  - id (uuid, PK)
  - name (text) - service name
  - description (text)
  - duration_minutes (integer) - estimated duration
  - price (decimal) - optional pricing
  - is_active (boolean)
  - created_at

  ### bookings
  - id (uuid, PK)
  - customer_id (FK -> customers)
  - service_id (FK -> services)
  - booking_date (date)
  - booking_time (time, optional)
  - staff_notes (text)
  - status: confirmed | completed | cancelled
  - confirmation_message (text) - customized message sent on booking
  - reminder_message (text) - customized message sent at 11am day before
  - confirmation_sent (boolean)
  - reminder_sent (boolean)
  - reminder_scheduled_at (timestamptz) - 11:00am day before booking
  - created_at

  ### message_templates
  - id (uuid, PK)
  - name (text)
  - type: confirmation | reminder
  - template (text) - supports {first_name}, {last_name}, {day}, {service}
  - is_default (boolean)
  - created_at

  ## Security
  - RLS enabled on all tables
  - Authenticated staff can perform all CRUD operations
  - No public access
*/

-- Enable pg_net for HTTP calls from database (for scheduled edge function calls)
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Customers table
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL,
  last_name text NOT NULL,
  phone text NOT NULL,
  email text DEFAULT '',
  address text DEFAULT '',
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated staff can view customers"
  ON customers FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated staff can insert customers"
  ON customers FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated staff can update customers"
  ON customers FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated staff can delete customers"
  ON customers FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Services table
CREATE TABLE IF NOT EXISTS services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text DEFAULT '',
  duration_minutes integer DEFAULT 60,
  price decimal(10,2),
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated staff can view services"
  ON services FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated staff can insert services"
  ON services FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated staff can update services"
  ON services FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated staff can delete services"
  ON services FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Bookings table
CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES customers(id) ON DELETE CASCADE,
  service_id uuid REFERENCES services(id) ON DELETE SET NULL,
  booking_date date NOT NULL,
  booking_time time,
  staff_notes text DEFAULT '',
  status text DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'completed', 'cancelled')),
  confirmation_message text NOT NULL DEFAULT '',
  reminder_message text NOT NULL DEFAULT '',
  confirmation_sent boolean DEFAULT false,
  reminder_sent boolean DEFAULT false,
  reminder_scheduled_at timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated staff can view bookings"
  ON bookings FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated staff can insert bookings"
  ON bookings FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated staff can update bookings"
  ON bookings FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated staff can delete bookings"
  ON bookings FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Message templates table
CREATE TABLE IF NOT EXISTS message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('confirmation', 'reminder')),
  template text NOT NULL,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE message_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated staff can view message templates"
  ON message_templates FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated staff can insert message templates"
  ON message_templates FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated staff can update message templates"
  ON message_templates FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated staff can delete message templates"
  ON message_templates FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Seed default services
INSERT INTO services (name, description, duration_minutes, price, is_active) VALUES
  ('End of Lease Cleaning', 'Thorough cleaning to meet lease-end requirements and bond return standards', 240, 350.00, true),
  ('Regular House Cleaning', 'Standard recurring house cleaning service', 120, 150.00, true),
  ('Carpet Steam Cleaning', 'Deep steam cleaning of carpets and rugs', 90, 200.00, true),
  ('Window Cleaning', 'Interior and exterior window cleaning', 90, 120.00, true),
  ('Pressure Washing', 'High-pressure cleaning of driveways, decks and exteriors', 120, 180.00, true),
  ('Bond Cleaning', 'Comprehensive bond-back cleaning package', 300, 420.00, true),
  ('Move-In Cleaning', 'Pre-move-in deep clean to prepare your new home', 180, 280.00, true),
  ('Commercial Cleaning', 'Office and commercial premises cleaning', 120, 220.00, true)
ON CONFLICT DO NOTHING;

-- Seed default message templates
INSERT INTO message_templates (name, type, template, is_default) VALUES
  (
    'Standard Confirmation',
    'confirmation',
    'Hi {first_name}, your booking with Pristine Properties Ballarat has been confirmed for {day}. We look forward to providing you with our {service} service. If you have any questions, please don''t hesitate to contact us. See you soon!',
    true
  ),
  (
    'Standard Reminder',
    'reminder',
    'Hi {first_name}, just a friendly reminder that your Pristine Properties Ballarat appointment is tomorrow, {day}. We will be there to take care of your {service}. If you need to make any changes, please contact us as soon as possible. See you tomorrow!',
    true
  )
ON CONFLICT DO NOTHING;
