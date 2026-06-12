import { useState } from 'react';
import { LayoutDashboard, CalendarDays, Users, Wrench, MessageSquare, Menu, X } from 'lucide-react';
import type { Page } from '../types';
import DayNotes from './DayNotes';

interface LayoutProps {
  page: Page;
  onNavigate: (page: Page) => void;
  children: React.ReactNode;
}

const navItems: { id: Page; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'bookings', label: 'Bookings', icon: CalendarDays },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'services', label: 'Services', icon: Wrench },
  { id: 'messages', label: 'Templates', icon: MessageSquare },
];

export default function Layout({ page, onNavigate, children }: LayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navigate = (p: Page) => {
    onNavigate(p);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">

      {/* ── Desktop sidebar ─────────────────────────────── */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-40 w-64 bg-teal-900 flex-col">
        <div className="flex items-center justify-center px-5 py-4 border-b border-teal-800">
          <img
            src="/Meshy_AI_2566bd4fbf1b785d05f460e8124ba29f13bdd83e3b52ce0abfd0c6d5028e0377.png"
            alt="Pristine Properties Ballarat"
            className="w-44 object-contain"
          />
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onNavigate(id)}
              className={`
                w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150
                ${page === id ? 'bg-white/15 text-white' : 'text-teal-200 hover:bg-white/10 hover:text-white'}
              `}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {label}
            </button>
          ))}
        </nav>
      </aside>

      {/* ── Mobile drawer overlay ────────────────────────── */}
      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          onClick={() => setDrawerOpen(false)}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

          {/* Drawer panel */}
          <div
            className="relative w-72 bg-teal-900 flex flex-col shadow-2xl"
            onClick={e => e.stopPropagation()}
            style={{ paddingTop: 'env(safe-area-inset-top)' }}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-teal-800">
              <img
                src="/Meshy_AI_2566bd4fbf1b785d05f460e8124ba29f13bdd83e3b52ce0abfd0c6d5028e0377.png"
                alt="Pristine Properties Ballarat"
                className="h-9 object-contain"
              />
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg text-teal-300 hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => navigate(id)}
                  className={`
                    w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors duration-150
                    ${page === id ? 'bg-white/15 text-white' : 'text-teal-200 hover:bg-white/10 hover:text-white'}
                  `}
                >
                  <Icon className="w-5 h-5 flex-shrink-0" />
                  {label}
                </button>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* ── Main content ─────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 lg:ml-64">

        {/* Top header */}
        <header
          className="flex items-center justify-between gap-3 px-4 bg-white border-b border-slate-200 sticky top-0 z-20"
          style={{ paddingTop: 'max(12px, env(safe-area-inset-top))', paddingBottom: '12px' }}
        >
          {/* Mobile: hamburger + logo */}
          <button
            onClick={() => setDrawerOpen(true)}
            className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 active:bg-slate-100 transition"
            aria-label="Open menu"
          >
            <Menu className="w-6 h-6" />
          </button>
          <img
            src="/Meshy_AI_2566bd4fbf1b785d05f460e8124ba29f13bdd83e3b52ce0abfd0c6d5028e0377.png"
            alt="Pristine Properties Ballarat"
            className="h-8 object-contain lg:hidden"
          />
          {/* Desktop: spacer so DayNotes stays right-aligned */}
          <div className="hidden lg:block flex-1" />
          <DayNotes />
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 lg:p-8 overflow-auto pb-24 lg:pb-8">
          {children}
        </main>
      </div>

      {/* ── Mobile bottom tab bar ────────────────────────── */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 flex"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {navItems.map(({ id, label, icon: Icon }) => {
          const active = page === id;
          return (
            <button
              key={id}
              onClick={() => onNavigate(id)}
              className="relative flex-1 flex flex-col items-center justify-center gap-0.5 pt-2 pb-2 transition-colors"
            >
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-teal-600 rounded-b-full" />
              )}
              <Icon className={`w-5 h-5 transition-colors ${active ? 'text-teal-700' : 'text-slate-400'}`} />
              <span className={`text-[10px] font-medium transition-colors ${active ? 'text-teal-700' : 'text-slate-400'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </nav>

    </div>
  );
}
