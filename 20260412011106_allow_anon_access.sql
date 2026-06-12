
/*
  # Allow anonymous (public) access to all booking system tables

  Removes the authenticated-only restriction so the system works
  without requiring staff to log in. All operations are now open
  to the anon role.
*/

-- Customers
DROP POLICY IF EXISTS "Authenticated staff can view customers" ON customers;
DROP POLICY IF EXISTS "Authenticated staff can insert customers" ON customers;
DROP POLICY IF EXISTS "Authenticated staff can update customers" ON customers;
DROP POLICY IF EXISTS "Authenticated staff can delete customers" ON customers;

CREATE POLICY "Public can view customers" ON customers FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public can insert customers" ON customers FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public can update customers" ON customers FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Public can delete customers" ON customers FOR DELETE TO anon, authenticated USING (true);

-- Services
DROP POLICY IF EXISTS "Authenticated staff can view services" ON services;
DROP POLICY IF EXISTS "Authenticated staff can insert services" ON services;
DROP POLICY IF EXISTS "Authenticated staff can update services" ON services;
DROP POLICY IF EXISTS "Authenticated staff can delete services" ON services;

CREATE POLICY "Public can view services" ON services FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public can insert services" ON services FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public can update services" ON services FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Public can delete services" ON services FOR DELETE TO anon, authenticated USING (true);

-- Bookings
DROP POLICY IF EXISTS "Authenticated staff can view bookings" ON bookings;
DROP POLICY IF EXISTS "Authenticated staff can insert bookings" ON bookings;
DROP POLICY IF EXISTS "Authenticated staff can update bookings" ON bookings;
DROP POLICY IF EXISTS "Authenticated staff can delete bookings" ON bookings;

CREATE POLICY "Public can view bookings" ON bookings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public can insert bookings" ON bookings FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public can update bookings" ON bookings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Public can delete bookings" ON bookings FOR DELETE TO anon, authenticated USING (true);

-- Message templates
DROP POLICY IF EXISTS "Authenticated staff can view message templates" ON message_templates;
DROP POLICY IF EXISTS "Authenticated staff can insert message templates" ON message_templates;
DROP POLICY IF EXISTS "Authenticated staff can update message templates" ON message_templates;
DROP POLICY IF EXISTS "Authenticated staff can delete message templates" ON message_templates;

CREATE POLICY "Public can view message templates" ON message_templates FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public can insert message templates" ON message_templates FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public can update message templates" ON message_templates FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Public can delete message templates" ON message_templates FOR DELETE TO anon, authenticated USING (true);
