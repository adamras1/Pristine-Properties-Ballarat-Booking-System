import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Booking } from '../types';
import { CalendarDays, Users, CheckCircle, Clock, ChevronRight } from 'lucide-react';

interface Props {
  onNavigate: (page: 'bookings' | 'customers') => void;
}

interface Stats {
  todayCount: number;
  upcomingCount: number;
  totalCustomers: number;
  completedThisWeek: number;
}

function formatDateLabel(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });
}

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

export default function DashboardPage({ onNavigate }: Props) {
  const [stats, setStats] = useState<Stats>({ todayCount: 0, upcomingCount: 0, totalCustomers: 0, completedThisWeek: 0 });
  const [todayBookings, setTodayBookings] = useState<Booking[]>([]);
  const [upcomingBookings, setUpcomingBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    setLoading(true);
    const today = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const weekEnd = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
    const weekStart = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];

    const [todayRes, upcomingRes, customersRes, completedRes] = await Promise.all([
      supabase.from('bookings').select('*, customer:customers(*), service:services(*)').eq('booking_date', today).neq('status', 'cancelled').order('booking_time'),
      supabase.from('bookings').select('*, customer:customers(*), service:services(*)').gte('booking_date', tomorrow).lte('booking_date', weekEnd).neq('status', 'cancelled').order('booking_date').order('booking_time').limit(5),
      supabase.from('customers').select('id', { count: 'exact', head: true }),
      supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'completed').gte('booking_date', weekStart),
    ]);

    setTodayBookings((todayRes.data as Booking[]) || []);
    setUpcomingBookings((upcomingRes.data as Booking[]) || []);
    setStats({
      todayCount: todayRes.data?.length || 0,
      upcomingCount: upcomingRes.data?.length || 0,
      totalCustomers: customersRes.count || 0,
      completedThisWeek: completedRes.count || 0,
    });
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const statCards = [
    { label: "Today's Bookings", value: stats.todayCount, icon: CalendarDays, color: 'text-teal-700', bg: 'bg-teal-50' },
    { label: 'Upcoming (7 days)', value: stats.upcomingCount, icon: Clock, color: 'text-blue-700', bg: 'bg-blue-50' },
    { label: 'Total Customers', value: stats.totalCustomers, icon: Users, color: 'text-amber-700', bg: 'bg-amber-50' },
    { label: 'Completed This Week', value: stats.completedThisWeek, icon: CheckCircle, color: 'text-green-700', bg: 'bg-green-50' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-slate-500 text-sm mt-1">
          {new Date().toLocaleDateString('en-AU', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className={`w-10 h-10 ${bg} rounded-xl flex items-center justify-center mb-3`}>
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <p className="text-2xl font-bold text-slate-900">{value}</p>
            <p className="text-sm text-slate-500 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Today's bookings */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-800">Today's Appointments</h2>
            <button onClick={() => onNavigate('bookings')} className="text-teal-700 text-sm hover:text-teal-800 flex items-center gap-1">
              View all <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-50">
            {todayBookings.length === 0 ? (
              <p className="px-5 py-8 text-center text-slate-400 text-sm">No appointments today</p>
            ) : (
              todayBookings.map(booking => (
                <div key={booking.id} className="px-5 py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800 text-sm">
                      {booking.customer?.first_name} {booking.customer?.last_name}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">{booking.service?.name || 'Service not set'}</p>
                    {booking.booking_time && (
                      <p className="text-xs text-teal-700 mt-0.5">
                        {booking.booking_time.slice(0, 5)}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={booking.status} />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Upcoming bookings */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-800">Upcoming This Week</h2>
            <button onClick={() => onNavigate('bookings')} className="text-teal-700 text-sm hover:text-teal-800 flex items-center gap-1">
              View all <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-50">
            {upcomingBookings.length === 0 ? (
              <p className="px-5 py-8 text-center text-slate-400 text-sm">No upcoming bookings this week</p>
            ) : (
              upcomingBookings.map(booking => (
                <div key={booking.id} className="px-5 py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800 text-sm">
                      {booking.customer?.first_name} {booking.customer?.last_name}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">{booking.service?.name || 'Service not set'}</p>
                    <p className="text-xs text-teal-700 mt-0.5">{formatDateLabel(booking.booking_date)}</p>
                  </div>
                  <StatusBadge status={booking.status} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
