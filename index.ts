export interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  square_id: string;
  created_at: string;
}

export interface Service {
  id: string;
  name: string;
  description: string;
  duration_minutes: number;
  price: number | null;
  is_active: boolean;
  created_at: string;
}

export type RecurrenceFrequency = 'weekly' | 'fortnightly' | 'every_3_weeks' | 'monthly';

export interface Booking {
  id: string;
  customer_id: string;
  service_id: string | null;
  booking_date: string;
  booking_time: string | null;
  staff_notes: string;
  status: 'confirmed' | 'completed' | 'cancelled';
  confirmation_message: string;
  reminder_message: string;
  confirmation_sent: boolean;
  reminder_sent: boolean;
  reminder_scheduled_at: string | null;
  is_recurring: boolean;
  recurrence_frequency: RecurrenceFrequency | null;
  recurrence_end_date: string | null;
  recurrence_parent_id: string | null;
  created_at: string;
  customer?: Customer;
  service?: Service;
}

export interface MessageTemplate {
  id: string;
  name: string;
  type: 'confirmation' | 'reminder';
  template: string;
  is_default: boolean;
  created_at: string;
}

export interface DayNote {
  id: string;
  note_date: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export type Page = 'dashboard' | 'bookings' | 'customers' | 'services' | 'messages';
