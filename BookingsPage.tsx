import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Booking, Customer, Service, MessageTemplate, RecurrenceFrequency, DayNote } from '../types';
import { Plus, Search, X, ChevronDown, Send, MessageSquare, AlertCircle, CheckCircle2, CalendarDays, User, Briefcase, StickyNote, Calendar, RefreshCw, Repeat, List, ChevronLeft, ChevronRight, Trash2, LayoutGrid, NotebookPen, Save, Clock, Phone, BellOff, MapPin, Navigation, Route, Mail, ReceiptText } from 'lucide-react';

function StatusBadge({ status }: { status: Booking['status'] }) {
  const styles = {
    confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
    completed: 'bg-green-50 text-green-700 border-green-200',
    cancelled: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[status]}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

function formatDay(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function fillTemplate(template: string, customer: Customer | undefined, service: Service | undefined, date: string): string {
  if (!customer || !date) return template;
  return template
    .replace(/\{first_name\}/g, customer.first_name)
    .replace(/\{last_name\}/g, customer.last_name)
    .replace(/\{day\}/g, date ? formatDay(date) : '')
    .replace(/\{service\}/g, service?.name || 'service')
    .replace(/\{address\}/g, customer.address || '');
}

interface BookingModalProps {
  booking: Booking | null;
  customers: Customer[];
  services: Service[];
  templates: MessageTemplate[];
  onClose: () => void;
  onSaved: () => void;
}

function BookingModal({ booking, customers, services, templates, onClose, onSaved }: BookingModalProps) {
  const isEdit = !!booking;
  const [customerId, setCustomerId] = useState(booking?.customer_id || '');
  const [serviceId, setServiceId] = useState(booking?.service_id || '');
  const [bookingDate, setBookingDate] = useState(booking?.booking_date || '');
  const [bookingTime, setBookingTime] = useState(booking?.booking_time?.slice(0, 5) || '');
  const [staffNotes, setStaffNotes] = useState(booking?.staff_notes || '');
  const [status, setStatus] = useState<Booking['status']>(booking?.status || 'confirmed');
  const [confirmationMsg, setConfirmationMsg] = useState(booking?.confirmation_message || '');
  const [reminderMsg, setReminderMsg] = useState(booking?.reminder_message || '');
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'details' | 'messages' | 'recurring'>('details');
  const [isRecurring, setIsRecurring] = useState(booking?.is_recurring || false);
  const [recurrenceFrequency, setRecurrenceFrequency] = useState<RecurrenceFrequency>(booking?.recurrence_frequency || 'weekly');
  const [sendConfirmation, setSendConfirmation] = useState(!isEdit);
  const [recurrenceEndDate, setRecurrenceEndDate] = useState(booking?.recurrence_end_date || '');

  const selectedCustomer = customers.find(c => c.id === customerId);
  const selectedService = services.find(s => s.id === serviceId);
  const filteredCustomers = customers.filter(c =>
    `${c.first_name} ${c.last_name} ${c.phone}`.toLowerCase().includes(customerSearch.toLowerCase())
  );

  const defaultConfirmation = templates.find(t => t.type === 'confirmation' && t.is_default);
  const defaultReminder = templates.find(t => t.type === 'reminder' && t.is_default);

  useEffect(() => {
    if (!isEdit && defaultConfirmation && !confirmationMsg) {
      setConfirmationMsg(defaultConfirmation.template);
    }
    if (!isEdit && defaultReminder && !reminderMsg) {
      setReminderMsg(defaultReminder.template);
    }
  }, [defaultConfirmation, defaultReminder]);

  const handleTemplateSelect = (type: 'confirmation' | 'reminder', templateText: string) => {
    if (type === 'confirmation') setConfirmationMsg(templateText);
    else setReminderMsg(templateText);
  };

  const computeReminderScheduledAt = (date: string): string | null => {
    if (!date) return null;
    const d = new Date(date + 'T11:00:00');
    d.setDate(d.getDate() - 1);
    return d.toISOString();
  };

  const getRecurringDates = (startDate: string, frequency: RecurrenceFrequency, endDate: string): string[] => {
    const dates: string[] = [];
    const end = endDate ? new Date(endDate + 'T00:00:00') : null;
    let current = new Date(startDate + 'T00:00:00');
    const maxOccurrences = 104;

    for (let i = 0; i < maxOccurrences; i++) {
      if (frequency === 'weekly') current.setDate(current.getDate() + 7);
      else if (frequency === 'fortnightly') current.setDate(current.getDate() + 14);
      else if (frequency === 'every_3_weeks') current.setDate(current.getDate() + 21);
      else if (frequency === 'monthly') current.setMonth(current.getMonth() + 1);

      if (end && current > end) break;

      const yyyy = current.getFullYear();
      const mm = String(current.getMonth() + 1).padStart(2, '0');
      const dd = String(current.getDate()).padStart(2, '0');
      dates.push(`${yyyy}-${mm}-${dd}`);
    }
    return dates;
  };

  const frequencyLabel = (f: RecurrenceFrequency): string => {
    return { weekly: 'Weekly', fortnightly: 'Fortnightly', every_3_weeks: 'Every 3 Weeks', monthly: 'Monthly' }[f];
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || !bookingDate) { setError('Please select a customer and booking date.'); return; }
    setLoading(true);
    setError('');

    const payload = {
      customer_id: customerId,
      service_id: serviceId || null,
      booking_date: bookingDate,
      booking_time: bookingTime || null,
      staff_notes: staffNotes,
      status,
      confirmation_message: confirmationMsg,
      reminder_message: reminderMsg,
      reminder_scheduled_at: computeReminderScheduledAt(bookingDate),
      is_recurring: isRecurring,
      recurrence_frequency: isRecurring ? recurrenceFrequency : null,
      recurrence_end_date: isRecurring && recurrenceEndDate ? recurrenceEndDate : null,
      recurrence_parent_id: null,
    };

    let savedBookingId = booking?.id;

    if (isEdit) {
      const { error: updateErr } = await supabase.from('bookings').update(payload).eq('id', booking!.id);
      if (updateErr) { setError(updateErr.message); setLoading(false); return; }
    } else {
      const { data, error: insertErr } = await supabase.from('bookings').insert(payload).select().single();
      if (insertErr) { setError(insertErr.message); setLoading(false); return; }
      savedBookingId = data.id;

      // Create recurring child bookings
      if (isRecurring && savedBookingId) {
        const futureDates = getRecurringDates(bookingDate, recurrenceFrequency, recurrenceEndDate);
        if (futureDates.length > 0) {
          const childBookings = futureDates.map(date => ({
            customer_id: customerId,
            service_id: serviceId || null,
            booking_date: date,
            booking_time: bookingTime || null,
            staff_notes: staffNotes,
            status: 'confirmed' as const,
            confirmation_message: confirmationMsg,
            reminder_message: reminderMsg,
            reminder_scheduled_at: computeReminderScheduledAt(date),
            is_recurring: true,
            recurrence_frequency: recurrenceFrequency,
            recurrence_end_date: recurrenceEndDate || null,
            recurrence_parent_id: savedBookingId,
          }));
          await supabase.from('bookings').insert(childBookings);
        }
      }

      // Send confirmation SMS or email fallback
      const hasPhone = !!(selectedCustomer?.phone && selectedCustomer.phone.trim());
      const hasEmail = !!(selectedCustomer?.email && selectedCustomer.email.trim());
      if (sendConfirmation && confirmationMsg && (hasPhone || hasEmail)) {
        try {
          const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
          const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
          const { data: { session } } = await supabase.auth.getSession();
          const payload: Record<string, string> = {
            bookingId: savedBookingId,
            type: 'confirmation',
            message: fillTemplate(confirmationMsg, selectedCustomer!, selectedService, bookingDate),
          };
          if (hasPhone) payload.phone = selectedCustomer!.phone;
          else payload.email = selectedCustomer!.email;
          const smsRes = await fetch(`${supabaseUrl}/functions/v1/send-sms`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${session?.access_token || anonKey}`,
            },
            body: JSON.stringify(payload),
          });
          const smsData = await smsRes.json();
          if (!smsData.success) {
            setError(`Booking saved, but message failed: ${smsData.error || 'Unknown error'}`);
            setLoading(false);
            return;
          }
        } catch (smsErr) {
          setError(`Booking saved, but message could not be sent: ${String(smsErr)}`);
          setLoading(false);
          return;
        }
      }
    }

    setLoading(false);
    onSaved();
  };

  const confirmationPreview = fillTemplate(confirmationMsg, selectedCustomer, selectedService, bookingDate);
  const reminderPreview = fillTemplate(reminderMsg, selectedCustomer, selectedService, bookingDate);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-semibold text-slate-800">{isEdit ? 'Edit Booking' : 'New Booking'}</h2>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-100 px-6">
          {(['details', 'recurring', 'messages'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors -mb-px flex items-center gap-1.5 ${
                activeTab === tab ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              {tab === 'recurring' && <Repeat className="w-3.5 h-3.5" />}
              {tab === 'details' ? 'Booking Details' : tab === 'recurring' ? (
                <span className="flex items-center gap-1">
                  Recurring
                  {isRecurring && <span className="ml-1 w-2 h-2 rounded-full bg-teal-500 inline-block" />}
                </span>
              ) : 'Messages'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {error && (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {activeTab === 'details' && (
              <>
                {/* Customer */}
                <div>
                  <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
                    <User className="w-3.5 h-3.5" /> Customer *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={selectedCustomer ? `${selectedCustomer.first_name} ${selectedCustomer.last_name} — ${selectedCustomer.phone}` : customerSearch}
                      onChange={e => { setCustomerSearch(e.target.value); setCustomerId(''); setShowCustomerDropdown(true); }}
                      onFocus={() => setShowCustomerDropdown(true)}
                      placeholder="Search by name or phone..."
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                    />
                    {customerId && (
                      <button type="button" onClick={() => { setCustomerId(''); setCustomerSearch(''); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    {showCustomerDropdown && !customerId && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-10 max-h-48 overflow-y-auto">
                        {filteredCustomers.length === 0 ? (
                          <p className="px-3 py-2.5 text-sm text-slate-400">No customers found</p>
                        ) : (
                          filteredCustomers.map(c => (
                            <button
                              type="button"
                              key={c.id}
                              onClick={() => { setCustomerId(c.id); setCustomerSearch(''); setShowCustomerDropdown(false); }}
                              className="w-full text-left px-3 py-2.5 text-sm hover:bg-slate-50 border-b border-slate-50 last:border-0"
                            >
                              <span className="font-medium text-slate-800">{c.first_name} {c.last_name}</span>
                              <span className="text-slate-400 ml-2">{c.phone}</span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Service */}
                <div>
                  <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
                    <Briefcase className="w-3.5 h-3.5" /> Service
                  </label>
                  <div className="relative">
                    <select
                      value={serviceId}
                      onChange={e => setServiceId(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 appearance-none bg-white"
                    >
                      <option value="">Select a service...</option>
                      {services.filter(s => s.is_active).map(s => (
                        <option key={s.id} value={s.id}>{s.name}{s.price ? ` — $${s.price}` : ''}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                {/* Date & Time */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
                      <Calendar className="w-3.5 h-3.5" /> Date *
                    </label>
                    <input
                      type="date"
                      value={bookingDate}
                      onChange={e => setBookingDate(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Time (optional)</label>
                    <input
                      type="time"
                      value={bookingTime}
                      onChange={e => setBookingTime(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                {/* Status (edit only) */}
                {isEdit && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Status</label>
                    <div className="relative">
                      <select
                        value={status}
                        onChange={e => setStatus(e.target.value as Booking['status'])}
                        className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 appearance-none bg-white"
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                    </div>
                  </div>
                )}

                {/* Staff Notes */}
                <div>
                  <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
                    <StickyNote className="w-3.5 h-3.5" /> Staff Notes
                  </label>
                  <textarea
                    value={staffNotes}
                    onChange={e => setStaffNotes(e.target.value)}
                    rows={3}
                    placeholder="Internal notes visible to staff only..."
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  />
                </div>
              </>
            )}

            {activeTab === 'recurring' && (
              <>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1">
                  <p className="text-sm font-medium text-slate-700">Set up a recurring schedule</p>
                  <p className="text-xs text-slate-500">When enabled, future bookings will be automatically created at the selected frequency. You can edit or delete individual bookings independently.</p>
                </div>

                {/* Enable toggle */}
                <div className="flex items-center justify-between p-4 border border-slate-200 rounded-xl bg-white">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${isRecurring ? 'bg-teal-50' : 'bg-slate-100'}`}>
                      <Repeat className={`w-4 h-4 ${isRecurring ? 'text-teal-600' : 'text-slate-400'}`} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-800">Recurring Booking</p>
                      <p className="text-xs text-slate-500">{isRecurring ? `Repeats ${frequencyLabel(recurrenceFrequency).toLowerCase()}` : 'One-off booking'}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsRecurring(!isRecurring)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${isRecurring ? 'bg-teal-600' : 'bg-slate-200'}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${isRecurring ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>

                {isRecurring && (
                  <>
                    {/* Frequency selector */}
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-3">Repeat Frequency</label>
                      <div className="grid grid-cols-2 gap-3">
                        {(['weekly', 'fortnightly', 'every_3_weeks', 'monthly'] as RecurrenceFrequency[]).map(freq => (
                          <button
                            key={freq}
                            type="button"
                            onClick={() => setRecurrenceFrequency(freq)}
                            className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all ${
                              recurrenceFrequency === freq
                                ? 'border-teal-500 bg-teal-50 text-teal-700'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <span className="text-sm font-semibold">{frequencyLabel(freq)}</span>
                            <span className="text-xs mt-0.5 opacity-70">
                              {freq === 'weekly' && 'Every 7 days'}
                              {freq === 'fortnightly' && 'Every 14 days'}
                              {freq === 'every_3_weeks' && 'Every 21 days'}
                              {freq === 'monthly' && 'Same date monthly'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* End date */}
                    <div>
                      <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
                        <Calendar className="w-3.5 h-3.5" /> End Date
                        <span className="text-slate-400 font-normal">(optional)</span>
                      </label>
                      <input
                        type="date"
                        value={recurrenceEndDate}
                        min={bookingDate || undefined}
                        onChange={e => setRecurrenceEndDate(e.target.value)}
                        className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <p className="text-xs text-slate-400 mt-1">Leave blank to create unlimited future occurrences</p>
                    </div>

                    {/* Preview upcoming dates */}
                    {bookingDate && (
                      <div className="bg-teal-50 border border-teal-200 rounded-xl p-4">
                        <p className="text-xs font-semibold text-teal-700 mb-2 uppercase tracking-wide">Upcoming Bookings Preview</p>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-sm text-teal-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-teal-500 flex-shrink-0" />
                            {formatDay(bookingDate)} <span className="text-teal-500 text-xs">(first booking)</span>
                          </div>
                          {getRecurringDates(bookingDate, recurrenceFrequency, recurrenceEndDate).slice(0, 5).map((d, i) => (
                            <div key={i} className="flex items-center gap-2 text-sm text-teal-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-teal-300 flex-shrink-0" />
                              {formatDay(d)}
                            </div>
                          ))}
                          {getRecurringDates(bookingDate, recurrenceFrequency, recurrenceEndDate).length > 5 && (
                            <p className="text-xs text-teal-600 pl-3.5 mt-1">
                              + {getRecurringDates(bookingDate, recurrenceFrequency, recurrenceEndDate).length - 5} more bookings
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {!bookingDate && (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-700">
                        Set a booking date on the Details tab to preview upcoming occurrences.
                      </div>
                    )}
                  </>
                )}
              </>
            )}

            {activeTab === 'messages' && (
              <>
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-800">
                  <strong>Variables:</strong> Use {'{first_name}'}, {'{last_name}'}, {'{day}'}, {'{service}'} in your messages. The day shown to customers will not include a time.
                </div>

                {/* Send confirmation toggle — new bookings only */}
                {!isEdit && (
                  <button
                    type="button"
                    onClick={() => setSendConfirmation(v => !v)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-colors ${
                      sendConfirmation
                        ? 'bg-teal-50 border-teal-200 text-teal-800'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {sendConfirmation ? <Send className="w-4 h-4 text-teal-600" /> : <BellOff className="w-4 h-4 text-slate-400" />}
                      <span className="text-sm font-medium">
                        {sendConfirmation ? 'Confirmation will be sent to customer' : 'No confirmation will be sent'}
                      </span>
                    </div>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                      sendConfirmation ? 'bg-teal-100 text-teal-700 border-teal-300' : 'bg-slate-100 text-slate-500 border-slate-300'
                    }`}>
                      {sendConfirmation ? 'ON' : 'OFF'}
                    </span>
                  </button>
                )}

                {/* Confirmation Message */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      <Send className="w-3.5 h-3.5 text-teal-600" /> Confirmation Message
                    </label>
                    <div className="flex gap-1">
                      {templates.filter(t => t.type === 'confirmation').map(t => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleTemplateSelect('confirmation', t.template)}
                          className="text-xs px-2 py-1 bg-teal-50 text-teal-700 rounded-md hover:bg-teal-100 border border-teal-200 transition"
                        >
                          {t.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    value={confirmationMsg}
                    onChange={e => setConfirmationMsg(e.target.value)}
                    rows={4}
                    placeholder="Message sent instantly when booking is created..."
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  />
                  {confirmationPreview && confirmationMsg !== confirmationPreview && (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5">
                      <p className="text-xs font-medium text-slate-500 mb-1">Preview:</p>
                      <p className="text-sm text-slate-700">{confirmationPreview}</p>
                    </div>
                  )}
                  {customerId && bookingDate && (
                    <div className="bg-teal-50 border border-teal-200 rounded-lg px-3 py-2.5">
                      <p className="text-xs font-medium text-teal-600 mb-1 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Message preview:</p>
                      <p className="text-sm text-teal-800">{confirmationPreview}</p>
                    </div>
                  )}
                </div>

                {/* Reminder Message */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      <MessageSquare className="w-3.5 h-3.5 text-blue-600" /> Reminder Message
                      <span className="text-xs text-slate-400 font-normal ml-1">(sent 11am the day before)</span>
                    </label>
                    <div className="flex gap-1">
                      {templates.filter(t => t.type === 'reminder').map(t => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleTemplateSelect('reminder', t.template)}
                          className="text-xs px-2 py-1 bg-blue-50 text-blue-700 rounded-md hover:bg-blue-100 border border-blue-200 transition"
                        >
                          {t.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    value={reminderMsg}
                    onChange={e => setReminderMsg(e.target.value)}
                    rows={4}
                    placeholder="Reminder message sent at 11am the day before the appointment..."
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  />
                  {customerId && bookingDate && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2.5">
                      <p className="text-xs font-medium text-blue-600 mb-1 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Message preview:</p>
                      <p className="text-sm text-blue-800">{reminderPreview}</p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-white transition">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition">
              {loading ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Booking & Send Confirmation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, n: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

function squareInvoiceUrl(squareId: string): string {
  return `https://squareup.com/dashboard/invoices/create?customer_id=${encodeURIComponent(squareId)}`;
}

function toDateStr(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function isToday(dateStr: string): boolean {
  return dateStr === toDateStr(new Date());
}

interface DayNoteCellProps {
  dateStr: string;
  notes: DayNote[];
  onChanged: (dateStr: string, notes: DayNote[]) => void;
}

function DayNoteCell({ dateStr, notes, onChanged }: DayNoteCellProps) {
  const [addingValue, setAddingValue] = useState('');
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');

  const addNote = async () => {
    if (!addingValue.trim()) { setAdding(false); return; }
    setSaving(true);
    const { data } = await supabase
      .from('day_notes')
      .insert({ note_date: dateStr, content: addingValue.trim() })
      .select()
      .maybeSingle();
    setSaving(false);
    if (data) onChanged(dateStr, [...notes, data as DayNote]);
    setAddingValue('');
    setAdding(false);
  };

  const saveEdit = async (id: string) => {
    if (!editingValue.trim()) { deleteNote(id); return; }
    setSaving(true);
    await supabase.from('day_notes').update({ content: editingValue.trim(), updated_at: new Date().toISOString() }).eq('id', id);
    setSaving(false);
    onChanged(dateStr, notes.map(n => n.id === id ? { ...n, content: editingValue.trim() } : n));
    setEditingId(null);
  };

  const deleteNote = async (id: string) => {
    await supabase.from('day_notes').delete().eq('id', id);
    onChanged(dateStr, notes.filter(n => n.id !== id));
    if (editingId === id) setEditingId(null);
  };

  return (
    <div className="mt-1 space-y-1" onClick={e => e.stopPropagation()}>
      {notes.map(n => (
        editingId === n.id ? (
          <div key={n.id} className="bg-amber-50 border border-amber-200 rounded-lg p-1.5">
            <textarea
              autoFocus
              value={editingValue}
              onChange={e => setEditingValue(e.target.value)}
              rows={2}
              className="w-full text-xs text-slate-700 resize-none bg-transparent focus:outline-none placeholder-slate-400"
            />
            <div className="flex gap-1 justify-between mt-1">
              <button onClick={() => deleteNote(n.id)} className="text-xs text-red-400 hover:text-red-600 px-1.5 py-0.5 rounded">Delete</button>
              <div className="flex gap-1">
                <button onClick={() => setEditingId(null)} className="text-xs text-slate-400 hover:text-slate-600 px-1.5 py-0.5 rounded">Cancel</button>
                <button
                  onClick={() => saveEdit(n.id)}
                  disabled={saving}
                  className="flex items-center gap-1 text-xs bg-teal-700 text-white px-2 py-0.5 rounded hover:bg-teal-800 disabled:opacity-50"
                >
                  <Save className="w-3 h-3" />
                  {saving ? '...' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            key={n.id}
            onClick={() => { setEditingId(n.id); setEditingValue(n.content); }}
            className="bg-amber-50 border border-amber-200 rounded px-1.5 py-1 cursor-pointer hover:bg-amber-100 transition-colors"
          >
            <div className="flex items-start gap-1">
              <NotebookPen className="w-3 h-3 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 leading-tight line-clamp-2">{n.content}</p>
            </div>
          </div>
        )
      ))}

      {adding ? (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-1.5">
          <textarea
            autoFocus
            value={addingValue}
            onChange={e => setAddingValue(e.target.value)}
            rows={2}
            className="w-full text-xs text-slate-700 resize-none bg-transparent focus:outline-none placeholder-slate-400"
            placeholder="Add a note..."
          />
          <div className="flex gap-1 justify-end mt-1">
            <button onClick={() => { setAdding(false); setAddingValue(''); }} className="text-xs text-slate-400 hover:text-slate-600 px-1.5 py-0.5 rounded">Cancel</button>
            <button
              onClick={addNote}
              disabled={saving}
              className="flex items-center gap-1 text-xs bg-teal-700 text-white px-2 py-0.5 rounded hover:bg-teal-800 disabled:opacity-50"
            >
              <Save className="w-3 h-3" />
              {saving ? '...' : 'Save'}
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={e => { e.stopPropagation(); setAdding(true); }}
          className="w-full flex items-center gap-1 text-xs text-slate-300 hover:text-amber-500 transition-colors"
        >
          <Plus className="w-3 h-3" />
          <span>Add note</span>
        </button>
      )}
    </div>
  );
}

interface CalendarViewProps {
  bookings: Booking[];
  weekStart: Date;
  onEdit: (b: Booking) => void;
  onDelete: (id: string) => void;
  dayNotes: Record<string, DayNote[]>;
  onNotesChanged: (dateStr: string, notes: DayNote[]) => void;
}

function CalendarView({ bookings, weekStart, onEdit, onDelete, dayNotes, onNotesChanged }: CalendarViewProps) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const [routeDay, setRouteDay] = useState<string | null>(null);

  const statusColors: Record<Booking['status'], string> = {
    confirmed: 'bg-blue-50 border-blue-200 text-blue-800',
    completed: 'bg-green-50 border-green-200 text-green-800',
    cancelled: 'bg-red-50 border-red-200 text-red-600 opacity-60',
  };

  const statusDot: Record<Booking['status'], string> = {
    confirmed: 'bg-blue-400',
    completed: 'bg-green-400',
    cancelled: 'bg-red-300',
  };

  const routeBookings = routeDay ? bookings.filter(b => b.booking_date === routeDay).sort((a, b) => (a.booking_time || '').localeCompare(b.booking_time || '')) : [];

  return (
    <>
      {routeDay && (
        <DayRouteModal
          dateStr={routeDay}
          bookings={routeBookings}
          onClose={() => setRouteDay(null)}
          onEdit={onEdit}
        />
      )}

      {/* Desktop 7-column grid */}
      <div className="hidden sm:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="grid grid-cols-7 border-b border-slate-100">
          {days.map((day, i) => {
            const dateStr = toDateStr(day);
            const today = isToday(dateStr);
            const dayBookings = bookings.filter(b => b.booking_date === dateStr);
            return (
              <div key={i} className={`px-2 py-2 text-center border-r border-slate-100 last:border-0 ${today ? 'bg-teal-50' : ''}`}>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{dayNames[i]}</p>
                <p className={`text-lg font-bold mt-0.5 w-8 h-8 flex items-center justify-center mx-auto rounded-full ${today ? 'bg-teal-600 text-white' : 'text-slate-800'}`}>
                  {day.getDate()}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">{day.toLocaleDateString('en-AU', { month: 'short' })}</p>
                {dayBookings.length > 0 && (
                  <button
                    onClick={() => setRouteDay(dateStr)}
                    title="View day route"
                    className="mt-1 inline-flex items-center gap-1 text-xs text-teal-600 hover:text-teal-800 font-medium px-1.5 py-0.5 rounded hover:bg-teal-50 transition"
                  >
                    <Route className="w-3 h-3" />
                    Route
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-7 min-h-[480px]">
          {days.map((day, i) => {
            const dateStr = toDateStr(day);
            const dayBookings = bookings
              .filter(b => b.booking_date === dateStr)
              .sort((a, b) => (a.booking_time || '').localeCompare(b.booking_time || ''));
            const today = isToday(dateStr);

            return (
              <div key={i} className={`border-r border-slate-100 last:border-0 p-2 space-y-1.5 ${today ? 'bg-teal-50/30' : ''}`}>
                {dayBookings.length === 0 && !(dayNotes[dateStr]?.length) && (
                  <div className="flex items-start justify-center pt-8">
                    <span className="text-xs text-slate-200 select-none">—</span>
                  </div>
                )}
                {dayBookings.map(booking => (
                  <div
                    key={booking.id}
                    onClick={() => onEdit(booking)}
                    className={`rounded-lg border px-2 py-1.5 cursor-pointer hover:shadow-sm transition-all group ${statusColors[booking.status]}`}
                  >
                    <div className="flex items-center gap-1 mb-0.5">
                      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${statusDot[booking.status]}`} />
                      {booking.booking_time && (
                        <span className="text-xs font-semibold opacity-70">{booking.booking_time.slice(0, 5)}</span>
                      )}
                      {booking.is_recurring && (
                        <Repeat className="w-2.5 h-2.5 opacity-50 flex-shrink-0 ml-auto" />
                      )}
                    </div>
                    <div className="flex items-center gap-1 min-w-0">
                      <p className="text-xs font-semibold leading-tight truncate flex-1">
                        {booking.customer?.first_name} {booking.customer?.last_name}
                      </p>
                      {booking.customer?.square_id && (
                        <a
                          href={squareInvoiceUrl(booking.customer.square_id)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          title="Create Square invoice"
                          className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-teal-600"
                        >
                          <ReceiptText className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    {booking.service && (
                      <p className="text-xs opacity-60 truncate leading-tight mt-0.5">{booking.service.name}</p>
                    )}
                    {booking.customer?.address && (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.customer.address)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={e => e.stopPropagation()}
                        className="flex items-center gap-1 mt-1 text-xs text-teal-600 hover:text-teal-800 font-medium transition-colors"
                      >
                        <MapPin className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">{booking.customer.address}</span>
                      </a>
                    )}
                    <button
                      onClick={e => { e.stopPropagation(); onDelete(booking.id); }}
                      className="mt-1 text-xs opacity-60 lg:opacity-0 lg:group-hover:opacity-60 hover:!opacity-100 transition-opacity text-red-600"
                    >
                      Delete
                    </button>
                  </div>
                ))}
                <DayNoteCell dateStr={dateStr} notes={dayNotes[dateStr] || []} onChanged={onNotesChanged} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile: stacked day cards */}
      <div className="sm:hidden space-y-3">
        {days.map((day, i) => {
          const dateStr = toDateStr(day);
          const dayBookings = bookings
            .filter(b => b.booking_date === dateStr)
            .sort((a, b) => (a.booking_time || '').localeCompare(b.booking_time || ''));
          const today = isToday(dateStr);

          return (
            <div key={i} className={`bg-white rounded-xl border shadow-sm overflow-hidden ${today ? 'border-teal-300' : 'border-slate-200'}`}>
              {/* Day header */}
              <div className={`px-4 py-3 flex items-center justify-between ${today ? 'bg-teal-600' : 'bg-slate-50 border-b border-slate-100'}`}>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg ${today ? 'bg-white text-teal-600' : 'bg-white text-slate-700 border border-slate-200'}`}>
                    {day.getDate()}
                  </div>
                  <div>
                    <p className={`text-sm font-semibold ${today ? 'text-white' : 'text-slate-700'}`}>{dayNames[i]} {day.toLocaleDateString('en-AU', { month: 'short' })}</p>
                    <p className={`text-xs ${today ? 'text-teal-100' : 'text-slate-400'}`}>
                      {dayBookings.length === 0 ? 'No bookings' : `${dayBookings.length} booking${dayBookings.length !== 1 ? 's' : ''}`}
                    </p>
                  </div>
                </div>
                {dayBookings.length > 0 && (
                  <button
                    onClick={() => setRouteDay(dateStr)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${today ? 'bg-white/20 text-white hover:bg-white/30' : 'bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200'}`}
                  >
                    <Route className="w-3.5 h-3.5" />
                    Route
                  </button>
                )}
              </div>

              {/* Bookings list */}
              {dayBookings.length > 0 && (
                <div className="divide-y divide-slate-50">
                  {dayBookings.map(booking => (
                    <div
                      key={booking.id}
                      onClick={() => onEdit(booking)}
                      className="px-4 py-3.5 flex items-start gap-3 cursor-pointer hover:bg-slate-50 active:bg-slate-100 transition-colors"
                    >
                      <span className={`mt-1 w-2.5 h-2.5 rounded-full flex-shrink-0 ${statusDot[booking.status]}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-800">{booking.customer?.first_name} {booking.customer?.last_name}</p>
                          {booking.booking_time && (
                            <span className="text-xs text-slate-400 flex items-center gap-0.5 font-medium">
                              <Clock className="w-3 h-3" />{booking.booking_time.slice(0, 5)}
                            </span>
                          )}
                          {booking.is_recurring && <Repeat className="w-3.5 h-3.5 text-teal-400" />}
                          {booking.customer?.square_id && (
                            <a
                              href={squareInvoiceUrl(booking.customer.square_id)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={e => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-xs text-teal-600 hover:text-teal-800 font-medium border border-teal-200 bg-teal-50 rounded px-1.5 py-0.5 transition-colors"
                            >
                              <ReceiptText className="w-3 h-3" />
                              Invoice
                            </a>
                          )}
                        </div>
                        {booking.service && (
                          <p className="text-sm text-slate-500 mt-0.5">{booking.service.name}</p>
                        )}
                        {booking.customer?.address && (
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.customer.address)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={e => e.stopPropagation()}
                            className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-teal-600 hover:text-teal-800 font-medium"
                          >
                            <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                            {booking.customer.address}
                          </a>
                        )}
                        {booking.customer?.phone && (
                          <a
                            href={`tel:${booking.customer.phone}`}
                            onClick={e => e.stopPropagation()}
                            className="mt-1 flex items-center gap-1 text-sm text-slate-400 hover:text-slate-600"
                          >
                            <Phone className="w-3.5 h-3.5" />{booking.customer.phone}
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Note */}
              <div className="px-4 pb-3">
                <DayNoteCell dateStr={dateStr} notes={dayNotes[dateStr] || []} onChanged={onNotesChanged} />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

interface MonthlyCalendarViewProps {
  bookings: Booking[];
  monthDate: Date;
  onEdit: (b: Booking) => void;
  onDelete: (id: string) => void;
  dayNotes: Record<string, DayNote[]>;
  onNotesChanged: (dateStr: string, notes: DayNote[]) => void;
}

function MonthlyCalendarView({ bookings, monthDate, onEdit, onDelete, dayNotes, onNotesChanged }: MonthlyCalendarViewProps) {
  const [routeDay, setRouteDay] = useState<string | null>(null);
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const startPadding = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
  const totalCells = startPadding + lastDay.getDate();
  const totalRows = Math.ceil(totalCells / 7);
  const cells = Array.from({ length: totalRows * 7 }, (_, i) => {
    const dayNum = i - startPadding + 1;
    if (dayNum < 1 || dayNum > lastDay.getDate()) return null;
    return new Date(year, month, dayNum);
  });

  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const statusColors: Record<Booking['status'], string> = {
    confirmed: 'bg-blue-50 border-blue-200 text-blue-800',
    completed: 'bg-green-50 border-green-200 text-green-800',
    cancelled: 'bg-red-50 border-red-200 text-red-600 opacity-60',
  };

  const statusDot: Record<Booking['status'], string> = {
    confirmed: 'bg-blue-400',
    completed: 'bg-green-400',
    cancelled: 'bg-red-300',
  };

  const routeBookings = routeDay ? bookings.filter(b => b.booking_date === routeDay).sort((a, b) => (a.booking_time || '').localeCompare(b.booking_time || '')) : [];

  return (
    <>
      {routeDay && (
        <DayRouteModal
          dateStr={routeDay}
          bookings={routeBookings}
          onClose={() => setRouteDay(null)}
          onEdit={onEdit}
        />
      )}
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50">
        {dayNames.map(d => (
          <div key={d} className="px-2 py-2.5 text-center border-r border-slate-100 last:border-0">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{d}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7" style={{ gridTemplateRows: `repeat(${totalRows}, minmax(120px, 1fr))` }}>
        {cells.map((day, i) => {
          if (!day) {
            return <div key={i} className="border-r border-b border-slate-100 last:border-r-0 bg-slate-50/50" />;
          }
          const dateStr = toDateStr(day);
          const today = isToday(dateStr);
          const dayBookings = bookings
            .filter(b => b.booking_date === dateStr)
            .sort((a, b) => (a.booking_time || '').localeCompare(b.booking_time || ''));
          const isLastCol = (i + 1) % 7 === 0;

          return (
            <div
              key={i}
              className={`border-r border-b border-slate-100 p-1.5 flex flex-col gap-1 ${isLastCol ? 'border-r-0' : ''} ${today ? 'bg-teal-50/40' : ''}`}
            >
              <div className="flex items-center justify-between mb-0.5">
                <span className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold ${today ? 'bg-teal-600 text-white' : 'text-slate-600'}`}>
                  {day.getDate()}
                </span>
                {dayBookings.length > 0 && (
                  <button
                    onClick={() => setRouteDay(dateStr)}
                    title="View route"
                    className="text-teal-500 hover:text-teal-700 transition-colors p-0.5 rounded"
                  >
                    <Route className="w-3 h-3" />
                  </button>
                )}
              </div>
              {dayBookings.slice(0, 3).map(booking => (
                <div
                  key={booking.id}
                  onClick={() => onEdit(booking)}
                  className={`rounded border px-1.5 py-1 cursor-pointer hover:shadow-sm transition-all group text-left ${statusColors[booking.status]}`}
                >
                  <div className="flex items-center gap-1">
                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${statusDot[booking.status]}`} />
                    <p className="text-xs font-semibold truncate flex-1 leading-tight">
                      {booking.booking_time ? booking.booking_time.slice(0, 5) + ' · ' : ''}{booking.customer?.first_name} {booking.customer?.last_name?.charAt(0)}.
                    </p>
                    {booking.is_recurring && <Repeat className="w-2 h-2 opacity-40 flex-shrink-0" />}
                    {booking.customer?.square_id && (
                      <a
                        href={squareInvoiceUrl(booking.customer.square_id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={e => e.stopPropagation()}
                        title="Create Square invoice"
                        className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-teal-600"
                      >
                        <ReceiptText className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                  {booking.customer?.address && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.customer.address)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="flex items-center gap-0.5 text-xs text-teal-600 hover:text-teal-800 font-medium leading-tight mt-0.5"
                    >
                      <MapPin className="w-2.5 h-2.5 flex-shrink-0" />
                      <span className="truncate">{booking.customer.address}</span>
                    </a>
                  )}
                  <button
                    onClick={e => { e.stopPropagation(); onDelete(booking.id); }}
                    className="text-xs opacity-60 lg:opacity-0 lg:group-hover:opacity-60 hover:!opacity-100 transition-opacity text-red-600 leading-none"
                  >
                    ×
                  </button>
                </div>
              ))}
              {dayBookings.length > 3 && (
                <p className="text-xs text-slate-400 pl-0.5">+{dayBookings.length - 3} more</p>
              )}
              <DayNoteCell dateStr={dateStr} note={dayNotes[dateStr] || ''} onSaved={onNoteSaved} />
            </div>
          );
        })}
      </div>
    </div>
    </>
  );
}

interface BookingDetailModalProps {
  booking: Booking;
  allBookings: Booking[];
  onClose: () => void;
  onReschedule: (b: Booking) => void;
  onSaved: () => void;
  onDelete: (id: string) => void;
}

const FREQ_LABELS: Record<RecurrenceFrequency, string> = {
  weekly: 'Every week',
  fortnightly: 'Every 2 weeks',
  every_3_weeks: 'Every 3 weeks',
  monthly: 'Every month',
};

function BookingDetailModal({ booking, allBookings, onClose, onReschedule, onSaved, onDelete }: BookingDetailModalProps) {
  const [editingFreq, setEditingFreq] = useState(false);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(booking.recurrence_frequency || 'weekly');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const parentId = booking.recurrence_parent_id || booking.id;
  const seriesBookings = allBookings
    .filter(b => b.id === parentId || b.recurrence_parent_id === parentId)
    .sort((a, b) => a.booking_date.localeCompare(b.booking_date));

  const upcomingCount = seriesBookings.filter(b => b.booking_date >= new Date().toISOString().split('T')[0]).length;

  const handleSaveFrequency = async () => {
    setSaving(true);
    const ids = seriesBookings.map(b => b.id);
    await supabase
      .from('bookings')
      .update({ recurrence_frequency: frequency })
      .in('id', ids);
    setSaving(false);
    setSaved(true);
    setEditingFreq(false);
    onSaved();
    setTimeout(() => setSaved(false), 2000);
  };

  const statusColors: Record<Booking['status'], string> = {
    confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
    completed: 'bg-green-50 text-green-700 border-green-200',
    cancelled: 'bg-red-50 text-red-700 border-red-200',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
              <User className="w-5 h-5 text-teal-600" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-800">
                {booking.customer?.first_name} {booking.customer?.last_name}
              </h3>
              <div className="flex flex-col gap-0.5 mt-0.5">
                {booking.customer?.phone && (
                  <a href={`tel:${booking.customer.phone}`} className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1 transition-colors">
                    <Phone className="w-3 h-3" />
                    {booking.customer.phone}
                  </a>
                )}
                {booking.customer?.email && (
                  <a href={`mailto:${booking.customer.email}`} className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1 transition-colors">
                    <Mail className="w-3 h-3" />
                    {booking.customer.email}
                  </a>
                )}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition flex-shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-4">
          {/* Booking info */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-xs text-slate-400 mb-1 flex items-center gap-1"><Calendar className="w-3 h-3" /> Date</p>
              <p className="text-sm font-semibold text-slate-700">
                {new Date(booking.booking_date + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            </div>
            {booking.booking_time ? (
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-400 mb-1 flex items-center gap-1"><Clock className="w-3 h-3" /> Time</p>
                <p className="text-sm font-semibold text-slate-700">{booking.booking_time.slice(0, 5)}</p>
              </div>
            ) : (
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-400 mb-1 flex items-center gap-1"><Briefcase className="w-3 h-3" /> Service</p>
                <p className="text-sm font-semibold text-slate-700">{booking.service?.name || <span className="text-slate-300 font-normal">None</span>}</p>
              </div>
            )}
          </div>

          {booking.booking_time && booking.service && (
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-xs text-slate-400 mb-1 flex items-center gap-1"><Briefcase className="w-3 h-3" /> Service</p>
              <p className="text-sm font-semibold text-slate-700">{booking.service.name}</p>
            </div>
          )}

          <div className="flex items-center gap-2 flex-wrap">
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${statusColors[booking.status]}`}>
              {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
            </span>
            {booking.is_recurring && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-teal-50 text-teal-700 border border-teal-200">
                <Repeat className="w-3 h-3" />
                Recurring
              </span>
            )}
          </div>

          {booking.customer?.address && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(booking.customer.address)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 bg-teal-50 border border-teal-200 rounded-xl px-4 py-3 text-sm text-teal-700 font-medium hover:bg-teal-100 transition-colors"
            >
              <MapPin className="w-4 h-4 flex-shrink-0 text-teal-500" />
              <span className="flex-1">{booking.customer.address}</span>
              <Navigation className="w-3.5 h-3.5 flex-shrink-0 text-teal-400" />
            </a>
          )}

          {/* Schedule / recurrence section */}
          {booking.is_recurring && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-50 px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Repeat className="w-4 h-4 text-teal-600" />
                  <span className="text-sm font-semibold text-slate-700">Schedule</span>
                </div>
                <button
                  onClick={() => { setEditingFreq(v => !v); setSaved(false); }}
                  className="text-xs text-teal-600 hover:text-teal-800 font-medium px-2 py-1 rounded-lg hover:bg-teal-50 transition"
                >
                  {editingFreq ? 'Cancel' : 'Change'}
                </button>
              </div>

              <div className="px-4 py-3 space-y-3">
                {!editingFreq ? (
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-600">Repeats</p>
                    <p className="text-sm font-semibold text-slate-800">
                      {booking.recurrence_frequency ? FREQ_LABELS[booking.recurrence_frequency] : '—'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500">Select new frequency — applies to all bookings in this series</p>
                    <div className="grid grid-cols-2 gap-2">
                      {(['weekly', 'fortnightly', 'every_3_weeks', 'monthly'] as RecurrenceFrequency[]).map(freq => (
                        <button
                          key={freq}
                          type="button"
                          onClick={() => setFrequency(freq)}
                          className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 transition-all text-center ${
                            frequency === freq
                              ? 'border-teal-500 bg-teal-50 text-teal-700'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <span className="text-xs font-semibold">{FREQ_LABELS[freq].replace('Every ', '')}</span>
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={handleSaveFrequency}
                      disabled={saving || frequency === booking.recurrence_frequency}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition"
                    >
                      {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save className="w-4 h-4" />}
                      {saving ? 'Saving...' : 'Save Schedule'}
                    </button>
                  </div>
                )}

                {saved && (
                  <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Schedule updated for all {seriesBookings.length} bookings in this series
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                  <p className="text-xs text-slate-400">Upcoming in series</p>
                  <p className="text-xs font-semibold text-slate-600">{upcomingCount} booking{upcomingCount !== 1 ? 's' : ''}</p>
                </div>
              </div>
            </div>
          )}

          {booking.staff_notes && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              <p className="text-xs text-amber-600 font-medium mb-1 flex items-center gap-1"><StickyNote className="w-3 h-3" /> Staff Notes</p>
              <p className="text-sm text-amber-800">{booking.staff_notes}</p>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-slate-100 flex flex-col gap-2">
          {booking.customer?.square_id && (
            <a
              href={`https://squareup.com/dashboard/customers/${booking.customer.square_id}/invoices`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-medium transition"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <rect x="2" y="2" width="20" height="20" rx="3" fill="currentColor" opacity="0.15"/>
                <path d="M7 8h10M7 12h10M7 16h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
              </svg>
              View Invoices in Square
            </a>
          )}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 transition"
            >
              Close
            </button>
            <button
              onClick={() => { onClose(); onDelete(booking.id); }}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 border border-red-200 text-red-600 hover:bg-red-50 rounded-lg text-sm font-medium transition"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
            <button
              onClick={() => { onClose(); onReschedule(booking); }}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-lg text-sm font-medium transition"
            >
              <Calendar className="w-4 h-4" />
              Reschedule
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface RescheduleModalProps {
  booking: Booking;
  onClose: () => void;
  onSaved: () => void;
}

function buildRescheduleMessage(name: string, service: string, date: string, time: string): string {
  const dateLabel = date
    ? new Date(date + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : 'your new date';
  return `Hi ${name}, your ${service} has been rescheduled to ${dateLabel}. If you have any issues please call Adam on 0448548097.`;
}

function RescheduleModal({ booking, onClose, onSaved }: RescheduleModalProps) {
  const [newDate, setNewDate] = useState(booking.booking_date);
  const [newTime, setNewTime] = useState(booking.booking_time?.slice(0, 5) || '');
  const [sendSms, setSendSms] = useState(true);
  const name = booking.customer?.first_name || 'there';
  const service = booking.service?.name || 'your appointment';
  const [smsMessage, setSmsMessage] = useState(() => buildRescheduleMessage(name, service, booking.booking_date, booking.booking_time?.slice(0, 5) || ''));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    setSmsMessage(buildRescheduleMessage(name, service, newDate, newTime));
  }, [newDate, newTime]);

  const computeReminderScheduledAt = (date: string): string | null => {
    if (!date) return null;
    const d = new Date(date + 'T11:00:00');
    d.setDate(d.getDate() - 1);
    return d.toISOString();
  };

  const handleSave = async () => {
    if (!newDate) { setError('Please select a new date.'); return; }
    setLoading(true);
    setError('');

    const { error: updateErr } = await supabase
      .from('bookings')
      .update({
        booking_date: newDate,
        booking_time: newTime || null,
        reminder_scheduled_at: computeReminderScheduledAt(newDate),
        reminder_sent: false,
        confirmation_sent: false,
      })
      .eq('id', booking.id);

    if (updateErr) { setError(updateErr.message); setLoading(false); return; }

    const reschedHasPhone = !!(booking.customer?.phone && booking.customer.phone.trim());
    const reschedHasEmail = !!(booking.customer?.email && booking.customer.email.trim());
    if (sendSms && (reschedHasPhone || reschedHasEmail) && smsMessage.trim()) {
      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
        const newDateLabel = new Date(newDate + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        const filledMessage = smsMessage
          .replace(/\{first_name\}/g, booking.customer!.first_name)
          .replace(/\{last_name\}/g, booking.customer!.last_name)
          .replace(/\{day\}/g, newDateLabel)
          .replace(/\{service\}/g, booking.service?.name || 'your appointment');
        const reschedPayload: Record<string, string> = { bookingId: booking.id, type: 'confirmation', message: filledMessage };
        if (reschedHasPhone) reschedPayload.phone = booking.customer!.phone;
        else reschedPayload.email = booking.customer!.email;
        await fetch(`${supabaseUrl}/functions/v1/send-sms`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${anonKey}` },
          body: JSON.stringify(reschedPayload),
        });
      } catch (_) {}
    }

    setSuccess(true);
    setLoading(false);
    setTimeout(() => { onSaved(); onClose(); }, 1000);
  };

  const newDateLabel = newDate
    ? new Date(newDate + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="px-6 pt-6 pb-4 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-teal-50 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-teal-600" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-800">Reschedule Appointment</h3>
                <p className="text-xs text-slate-500 mt-0.5">{booking.customer?.first_name} {booking.customer?.last_name}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-6 py-5 space-y-4">
          {booking.service && (
            <div className="bg-slate-50 rounded-xl px-4 py-3 flex items-center gap-3">
              <Briefcase className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Service</p>
                <p className="text-sm font-medium text-slate-700">{booking.service.name}</p>
              </div>
              <div className="ml-auto text-right">
                <p className="text-xs text-slate-500">Current date</p>
                <p className="text-sm font-medium text-slate-600">{new Date(booking.booking_date + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">New Date <span className="text-red-400">*</span></label>
              <input
                type="date"
                value={newDate}
                onChange={e => setNewDate(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">New Time</label>
              <input
                type="time"
                value={newTime}
                onChange={e => setNewTime(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {newDateLabel && newDate !== booking.booking_date && (
            <div className="flex items-center gap-2 px-3 py-2 bg-teal-50 border border-teal-100 rounded-lg">
              <CheckCircle2 className="w-4 h-4 text-teal-500 flex-shrink-0" />
              <p className="text-xs text-teal-700 font-medium">Moving to {newDateLabel}{newTime ? ` at ${newTime}` : ''}</p>
            </div>
          )}

          <div className="space-y-3">
            {sendSms ? (
              <div className="border border-teal-200 rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 bg-teal-50">
                  <div className="flex items-center gap-2">
                    <Send className="w-4 h-4 text-teal-600" />
                    <span className="text-sm font-medium text-teal-700">
                      {booking.customer?.phone ? 'SMS will be sent to customer' : 'Email will be sent to customer'}
                    </span>
                  </div>
                  <button
                    onClick={() => setSendSms(false)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-500 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition"
                  >
                    <BellOff className="w-3.5 h-3.5" />
                    Don't send
                  </button>
                </div>
                <div className="px-4 pb-4 pt-3">
                  {!booking.customer?.phone && !booking.customer?.email && (
                    <p className="text-xs text-amber-600 mb-2 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> No phone or email on file for this customer.</p>
                  )}
                  {!booking.customer?.phone && booking.customer?.email && (
                    <p className="text-xs text-blue-600 mb-2 flex items-center gap-1"><Mail className="w-3 h-3" /> No phone — message will be sent to {booking.customer.email}</p>
                  )}
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">Message</label>
                  <textarea
                    value={smsMessage}
                    onChange={e => setSmsMessage(e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                    placeholder="Enter a message to send to the customer..."
                  />
                  <p className="text-xs text-slate-400 mt-1">Use {'{first_name}'}, {'{day}'}, {'{service}'} as placeholders.</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="flex items-center gap-2">
                  <BellOff className="w-4 h-4 text-slate-400" />
                  <span className="text-sm text-slate-500">No message will be sent to customer</span>
                </div>
                <button
                  onClick={() => setSendSms(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send message
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-2.5">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              Appointment rescheduled{sendSms && (booking.customer?.phone || booking.customer?.email) ? ' and message sent' : ''}!
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={loading || success || !newDate}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition"
          >
            {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            {loading ? 'Saving...' : 'Reschedule'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface DeleteConfirmModalProps {
  booking: Booking;
  onClose: () => void;
  onDeleteSingle: () => void;
  onDeleteFuture: () => void;
}

function DeleteConfirmModal({ booking, onClose, onDeleteSingle, onDeleteFuture }: DeleteConfirmModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="px-6 pt-6 pb-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
              <AlertCircle className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-800">Delete Booking</h3>
              <p className="text-sm text-slate-500 mt-1">
                This is a recurring booking for <span className="font-medium text-slate-700">{booking.customer?.first_name} {booking.customer?.last_name}</span> on <span className="font-medium text-slate-700">{formatDay(booking.booking_date)}</span>.
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 pb-2 space-y-2.5">
          <button
            onClick={onDeleteSingle}
            className="w-full flex items-start gap-3 p-4 border-2 border-slate-200 hover:border-red-200 hover:bg-red-50 rounded-xl transition-all text-left group"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-100 group-hover:bg-red-100 flex items-center justify-center flex-shrink-0 transition-colors">
              <Calendar className="w-4 h-4 text-slate-500 group-hover:text-red-500 transition-colors" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-700 group-hover:text-red-700 transition-colors">Delete this booking only</p>
              <p className="text-xs text-slate-400 mt-0.5">Only removes this single occurrence. Future bookings remain.</p>
            </div>
          </button>

          <button
            onClick={onDeleteFuture}
            className="w-full flex items-start gap-3 p-4 border-2 border-slate-200 hover:border-red-300 hover:bg-red-50 rounded-xl transition-all text-left group"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-100 group-hover:bg-red-100 flex items-center justify-center flex-shrink-0 transition-colors">
              <Repeat className="w-4 h-4 text-slate-500 group-hover:text-red-500 transition-colors" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-700 group-hover:text-red-700 transition-colors">Delete this and all future bookings</p>
              <p className="text-xs text-slate-400 mt-0.5">Removes this occurrence and every booking on or after this date in the series.</p>
            </div>
          </button>
        </div>

        <div className="px-6 py-4">
          <button
            onClick={onClose}
            className="w-full px-4 py-2.5 border border-slate-200 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 transition"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

interface DayRouteModalProps {
  dateStr: string;
  bookings: Booking[];
  onClose: () => void;
  onEdit: (b: Booking) => void;
}

function DayRouteModal({ dateStr, bookings, onClose, onEdit }: DayRouteModalProps) {
  const dayLabel = new Date(dateStr + 'T00:00:00').toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });

  // Sort by time for timed bookings; untimed go at the end in original order
  const withTime = bookings.filter(b => b.booking_time).sort((a, b) => (a.booking_time || '').localeCompare(b.booking_time || ''));
  const noTime = bookings.filter(b => !b.booking_time);
  const sorted = [...withTime, ...noTime];

  const addressedStops = sorted.filter(b => b.customer?.address);
  const noAddressStops = sorted.filter(b => !b.customer?.address);

  // Build the Google Maps URL with `optimize:true` in the waypoints so Google
  // reorders the middle stops for the fastest driving route.
  // Format: ?api=1&origin=FIRST&destination=LAST&waypoints=optimize:true|STOP2|STOP3&travelmode=driving
  let mapsUrl: string | null = null;
  if (addressedStops.length === 1) {
    mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressedStops[0].customer!.address!)}`;
  } else if (addressedStops.length >= 2) {
    const addresses = addressedStops.map(b => b.customer!.address!);
    const origin = encodeURIComponent(addresses[0]);
    const destination = encodeURIComponent(addresses[addresses.length - 1]);
    if (addresses.length === 2) {
      mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&travelmode=driving`;
    } else {
      const middleWaypoints = addresses.slice(1, -1).map(a => encodeURIComponent(a)).join('|');
      mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&waypoints=optimize:true|${middleWaypoints}&travelmode=driving`;
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl w-full sm:max-w-md max-h-[85vh] flex flex-col">
        <div className="px-5 pt-5 pb-4 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
              <Route className="w-5 h-5 text-teal-600" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-800">Day Route</h3>
              <p className="text-xs text-slate-400 mt-0.5">{dayLabel} · {sorted.length} stop{sorted.length !== 1 ? 's' : ''}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition flex-shrink-0 mt-0.5">
            <X className="w-4 h-4" />
          </button>
        </div>

        {mapsUrl && addressedStops.length >= 3 && (
          <div className="px-5 pt-3 pb-0">
            <div className="flex items-start gap-2 px-3 py-2 bg-teal-50 border border-teal-100 rounded-lg">
              <Navigation className="w-3.5 h-3.5 text-teal-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-teal-700">Google Maps will automatically reorder these stops for the fastest driving route when you tap Open in Maps.</p>
            </div>
          </div>
        )}

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-2">
          {sorted.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">No bookings on this day.</p>
          ) : sorted.map((b, idx) => (
            <div
              key={b.id}
              onClick={() => { onClose(); onEdit(b); }}
              className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 hover:border-teal-200 hover:bg-teal-50/30 cursor-pointer transition-all"
            >
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5 ${b.customer?.address ? 'bg-teal-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
                {idx + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold text-slate-800 text-sm">{b.customer?.first_name} {b.customer?.last_name}</p>
                  {b.booking_time && (
                    <span className="text-xs text-slate-400 flex items-center gap-0.5">
                      <Clock className="w-3 h-3" />{b.booking_time.slice(0, 5)}
                    </span>
                  )}
                  {b.service && (
                    <span className="text-xs text-slate-400">{b.service.name}</span>
                  )}
                  {b.customer?.square_id && (
                    <a
                      href={squareInvoiceUrl(b.customer.square_id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-xs text-teal-600 hover:text-teal-800 font-medium border border-teal-200 bg-teal-50 rounded px-1.5 py-0.5 transition-colors"
                    >
                      <ReceiptText className="w-3 h-3" />
                      Invoice
                    </a>
                  )}
                </div>
                {b.customer?.address ? (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.customer.address)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={e => e.stopPropagation()}
                    className="mt-1 inline-flex items-center gap-1 text-xs text-teal-600 hover:text-teal-800 font-medium"
                  >
                    <MapPin className="w-3 h-3 flex-shrink-0" />
                    {b.customer.address}
                  </a>
                ) : (
                  <p className="mt-0.5 text-xs text-amber-500 flex items-center gap-1"><MapPin className="w-3 h-3" />No address — won't appear in route</p>
                )}
                {b.customer?.phone && (
                  <a href={`tel:${b.customer.phone}`} onClick={e => e.stopPropagation()} className="mt-0.5 flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600">
                    <Phone className="w-3 h-3" />{b.customer.phone}
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 py-4 border-t border-slate-100 flex gap-3">
          <button onClick={onClose} className="flex-1 px-4 py-3 border border-slate-200 text-slate-600 rounded-xl text-sm font-medium hover:bg-slate-50 transition">
            Close
          </button>
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-sm font-medium transition"
            >
              <Navigation className="w-4 h-4" />
              Open in Maps
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function ClearAllModal({ onClose, onConfirm, bookingCount }: { onClose: () => void; onConfirm: () => void; bookingCount: number }) {
  const [confirming, setConfirming] = useState(false);

  const handleConfirm = async () => {
    setConfirming(true);
    await onConfirm();
    setConfirming(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="px-6 pt-6 pb-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
              <Trash2 className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-800">Clear All Bookings</h3>
              <p className="text-sm text-slate-500 mt-1">
                This will permanently delete all <span className="font-semibold text-slate-700">{bookingCount}</span> booking{bookingCount !== 1 ? 's' : ''} and cannot be undone.
              </p>
            </div>
          </div>
        </div>
        <div className="px-6 pb-4 space-y-3">
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
            All booking history, recurring series, and scheduled reminders will be removed.
          </div>
          <button
            onClick={handleConfirm}
            disabled={confirming}
            className="w-full px-4 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition"
          >
            {confirming ? 'Clearing...' : 'Yes, Delete All Bookings'}
          </button>
          <button
            onClick={onClose}
            disabled={confirming}
            className="w-full px-4 py-2.5 border border-slate-200 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 transition"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [resendResult, setResendResult] = useState<{ id: string; ok: boolean; message: string } | null>(null);
  const [viewMode, setViewMode] = useState<'week' | 'month' | 'list'>('week');
  const [weekStart, setWeekStart] = useState<Date>(() => getWeekStart(new Date()));
  const [monthDate, setMonthDate] = useState<Date>(() => { const d = new Date(); d.setDate(1); d.setHours(0,0,0,0); return d; });
  const [calendarReady, setCalendarReady] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Booking | null>(null);
  const [showClearAll, setShowClearAll] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [detailTarget, setDetailTarget] = useState<Booking | null>(null);
  const [dayNotes, setDayNotes] = useState<Record<string, DayNote[]>>({});

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    const [bookingsRes, customersRes, servicesRes, templatesRes, notesRes] = await Promise.all([
      supabase.from('bookings').select('*, customer:customers(*), service:services(*)').order('booking_date', { ascending: true }).order('booking_time').limit(10000),
      supabase.from('customers').select('*').order('first_name'),
      supabase.from('services').select('*').order('name'),
      supabase.from('message_templates').select('*').order('created_at'),
      supabase.from('day_notes').select('*').order('created_at'),
    ]);
    const loadedBookings = (bookingsRes.data as Booking[]) || [];
    setBookings(loadedBookings);
    setCustomers((customersRes.data as Customer[]) || []);
    setServices((servicesRes.data as Service[]) || []);
    setTemplates((templatesRes.data as MessageTemplate[]) || []);

    // Auto-navigate calendar to nearest upcoming booking
    if (loadedBookings.length > 0) {
      const today = toDateStr(new Date());
      const dates = loadedBookings.map(b => b.booking_date).filter(Boolean).sort();
      const nearest = dates.find(d => d >= today) ?? dates[dates.length - 1];
      const nearestDate = new Date(nearest + 'T00:00:00');
      setWeekStart(getWeekStart(nearestDate));
      setMonthDate(new Date(nearestDate.getFullYear(), nearestDate.getMonth(), 1));
    }
    setCalendarReady(true);
    const notesMap: Record<string, DayNote[]> = {};
    for (const row of ((notesRes.data || []) as DayNote[])) {
      if (!notesMap[row.note_date]) notesMap[row.note_date] = [];
      notesMap[row.note_date].push(row);
    }
    setDayNotes(notesMap);
    setLoading(false);
  };

  const handleNotesChanged = (dateStr: string, notes: DayNote[]) => {
    setDayNotes(prev => ({ ...prev, [dateStr]: notes }));
  };

  const handleDelete = (id: string) => {
    const booking = bookings.find(b => b.id === id);
    if (!booking) return;
    if (booking.is_recurring) {
      setDeleteTarget(booking);
    } else {
      if (!confirm('Are you sure you want to delete this booking?')) return;
      supabase.from('bookings').delete().eq('id', id).then(() => loadAll());
    }
  };

  const handleDeleteSingle = async () => {
    if (!deleteTarget) return;
    await supabase.from('bookings').delete().eq('id', deleteTarget.id);
    setDeleteTarget(null);
    loadAll();
  };

  const handleDeleteFuture = async () => {
    if (!deleteTarget) return;
    const parentId = deleteTarget.recurrence_parent_id || deleteTarget.id;
    const date = deleteTarget.booking_date;
    await supabase
      .from('bookings')
      .delete()
      .or(`id.eq.${deleteTarget.id},and(recurrence_parent_id.eq.${parentId},booking_date.gte.${date})`);
    setDeleteTarget(null);
    loadAll();
  };

  const handleClearAll = async () => {
    await supabase.from('bookings').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    setShowClearAll(false);
    loadAll();
  };

  const handleResend = async (booking: Booking) => {
    const resendHasPhone = !!(booking.customer?.phone && booking.customer.phone.trim());
    const resendHasEmail = !!(booking.customer?.email && booking.customer.email.trim());
    if ((!resendHasPhone && !resendHasEmail) || !booking.confirmation_message) return;
    setResendingId(booking.id);
    setResendResult(null);
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      const message = booking.confirmation_message
        .replace(/\{first_name\}/g, booking.customer!.first_name)
        .replace(/\{last_name\}/g, booking.customer!.last_name)
        .replace(/\{day\}/g, formatDay(booking.booking_date))
        .replace(/\{service\}/g, booking.service?.name || 'service');
      const resendPayload: Record<string, string> = { bookingId: booking.id, type: 'confirmation', message };
      if (resendHasPhone) resendPayload.phone = booking.customer!.phone;
      else resendPayload.email = booking.customer!.email;
      const res = await fetch(`${supabaseUrl}/functions/v1/send-sms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${anonKey}` },
        body: JSON.stringify(resendPayload),
      });
      const data = await res.json();
      setResendResult({
        id: booking.id,
        ok: data.success,
        message: data.success ? 'Confirmation resent successfully' : (data.error || 'Send failed'),
      });
      if (data.success) loadAll();
    } catch (e) {
      setResendResult({ id: booking.id, ok: false, message: String(e) });
    }
    setResendingId(null);
  };

  const filtered = bookings.filter(b => {
    const name = `${b.customer?.first_name} ${b.customer?.last_name}`.toLowerCase();
    const matchSearch = !search || name.includes(search.toLowerCase()) || b.service?.name?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' || b.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const weekEnd = addDays(weekStart, 6);
  const weekLabel = weekStart.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }) + ' – ' + weekEnd.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
  const monthLabel = monthDate.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' });

  const calendarFiltered = bookings.filter(b => {
    const matchStatus = statusFilter === 'all' || b.status === statusFilter;
    return matchStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Bookings</h1>
          <p className="text-slate-500 text-sm mt-0.5">{bookings.length} total bookings</p>
        </div>
        <div className="flex items-center gap-3">
          {/* View toggle */}
          <div className="flex bg-slate-100 rounded-lg p-1 gap-1">
            <button
              onClick={() => setViewMode('week')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${viewMode === 'week' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <CalendarDays className="w-4 h-4" />
              Week
            </button>
            <button
              onClick={() => setViewMode('month')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${viewMode === 'month' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <LayoutGrid className="w-4 h-4" />
              Month
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${viewMode === 'list' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <List className="w-4 h-4" />
              List
            </button>
          </div>
          <button
            onClick={() => { setEditingBooking(null); setShowModal(true); }}
            className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Booking
          </button>
        </div>
      </div>

      {/* Filters row */}
      <div className="flex flex-col sm:flex-row gap-3 items-center">
        {viewMode === 'week' ? (
          <>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setWeekStart(w => addDays(w, -7))}
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setWeekStart(getWeekStart(new Date()))}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 transition"
              >
                Today
              </button>
              <button
                onClick={() => setWeekStart(w => addDays(w, 7))}
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="text-sm font-medium text-slate-700 ml-1">{weekLabel}</span>
            </div>
            <div className="sm:ml-auto relative">
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="pl-3 pr-8 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 appearance-none bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </>
        ) : viewMode === 'month' ? (
          <>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setMonthDate(d => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => { const t = new Date(); setMonthDate(new Date(t.getFullYear(), t.getMonth(), 1)); }}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 transition"
              >
                Today
              </button>
              <button
                onClick={() => setMonthDate(d => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="text-sm font-medium text-slate-700 ml-1">{monthLabel}</span>
            </div>
            <div className="sm:ml-auto relative">
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="pl-3 pr-8 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 appearance-none bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </>
        ) : (
          <>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search by customer or service..."
                className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div className="relative">
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="pl-3 pr-8 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 appearance-none bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </>
        )}
      </div>

      {loading || !calendarReady ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : viewMode === 'week' ? (
        <CalendarView
          bookings={calendarFiltered}
          weekStart={weekStart}
          onEdit={b => setDetailTarget(b)}
          onDelete={handleDelete}
          dayNotes={dayNotes}
          onNotesChanged={handleNotesChanged}
        />
      ) : viewMode === 'month' ? (
        <MonthlyCalendarView
          bookings={calendarFiltered}
          monthDate={monthDate}
          onEdit={b => setDetailTarget(b)}
          onDelete={handleDelete}
          dayNotes={dayNotes}
          onNotesChanged={handleNotesChanged}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <CalendarDays className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No bookings found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50">
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-5 py-3">Customer</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-5 py-3">Service</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-5 py-3">Date</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-5 py-3">Status</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-5 py-3">Messages</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filtered.map(booking => (
                    <tr key={booking.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-800 text-sm">{booking.customer?.first_name} {booking.customer?.last_name}</p>
                        <p className="text-xs text-slate-400">{booking.customer?.phone}</p>
                      </td>
                      <td className="px-5 py-3.5 text-sm text-slate-600">
                        <div className="flex flex-col gap-1">
                          <span>{booking.service?.name || <span className="text-slate-300">—</span>}</span>
                          {booking.is_recurring && (
                            <span className="inline-flex items-center gap-1 text-xs text-teal-600">
                              <Repeat className="w-3 h-3" />
                              {booking.recurrence_frequency ? { weekly: 'Weekly', fortnightly: 'Fortnightly', every_3_weeks: 'Every 3 wks', monthly: 'Monthly' }[booking.recurrence_frequency] : 'Recurring'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-sm text-slate-700">{formatDay(booking.booking_date)}</p>
                        {booking.booking_time && <p className="text-xs text-slate-400">{booking.booking_time.slice(0, 5)}</p>}
                      </td>
                      <td className="px-5 py-3.5"><StatusBadge status={booking.status} /></td>
                      <td className="px-5 py-3.5">
                        <div className="flex gap-1.5">
                          <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border ${booking.confirmation_sent ? 'bg-green-50 text-green-700 border-green-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                            <Send className="w-2.5 h-2.5" />
                            {booking.confirmation_sent ? 'Sent' : 'Pending'}
                          </span>
                          <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border ${booking.reminder_sent ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                            <MessageSquare className="w-2.5 h-2.5" />
                            {booking.reminder_sent ? 'Sent' : 'Scheduled'}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex gap-2 justify-end flex-wrap">
                          {resendResult?.id === booking.id && (
                            <span className={`text-xs px-2 py-1 rounded-md border ${resendResult.ok ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-600 border-red-200'}`}>
                              {resendResult.message}
                            </span>
                          )}
                          <button
                            onClick={() => handleResend(booking)}
                            disabled={resendingId === booking.id || booking.status === 'cancelled'}
                            title="Resend confirmation SMS"
                            className="text-xs px-3 py-1.5 border border-teal-200 text-teal-700 rounded-lg hover:bg-teal-50 disabled:opacity-40 transition flex items-center gap-1"
                          >
                            <RefreshCw className={`w-3 h-3 ${resendingId === booking.id ? 'animate-spin' : ''}`} />
                            Resend
                          </button>
                          <button
                            onClick={() => { setEditingBooking(booking); setShowModal(true); }}
                            className="text-xs px-3 py-1.5 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(booking.id)}
                            className="text-xs px-3 py-1.5 border border-red-100 text-red-500 rounded-lg hover:bg-red-50 transition"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {showModal && (
        <BookingModal
          booking={editingBooking}
          customers={customers}
          services={services}
          templates={templates}
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); loadAll(); }}
        />
      )}

      {detailTarget && (
        <BookingDetailModal
          booking={detailTarget}
          allBookings={bookings}
          onClose={() => setDetailTarget(null)}
          onReschedule={b => { setDetailTarget(null); setRescheduleTarget(b); }}
          onSaved={() => loadAll()}
          onDelete={id => { setDetailTarget(null); handleDelete(id); }}
        />
      )}

      {rescheduleTarget && (
        <RescheduleModal
          booking={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onSaved={() => { setRescheduleTarget(null); loadAll(); }}
        />
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          booking={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleteSingle={handleDeleteSingle}
          onDeleteFuture={handleDeleteFuture}
        />
      )}

      {showClearAll && (
        <ClearAllModal
          bookingCount={bookings.length}
          onClose={() => setShowClearAll(false)}
          onConfirm={handleClearAll}
        />
      )}
    </div>
  );
}
