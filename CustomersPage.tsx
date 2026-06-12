import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Customer } from '../types';
import {
  Plus, Search, X, User, Phone, Mail, MapPin, StickyNote,
  AlertCircle, RefreshCw, CheckCircle2, Key, Send, MessageSquare,
} from 'lucide-react';

interface CustomerModalProps {
  customer: Customer | null;
  onClose: () => void;
  onSaved: () => void;
}

function CustomerModal({ customer, onClose, onSaved }: CustomerModalProps) {
  const isEdit = !!customer;
  const [firstName, setFirstName] = useState(customer?.first_name || '');
  const [lastName, setLastName] = useState(customer?.last_name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [address, setAddress] = useState(customer?.address || '');
  const [notes, setNotes] = useState(customer?.notes || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const payload = { first_name: firstName, last_name: lastName, phone, email, address, notes };
    const { error: err } = isEdit
      ? await supabase.from('customers').update(payload).eq('id', customer!.id)
      : await supabase.from('customers').insert(payload);
    if (err) { setError(err.message); setLoading(false); return; }
    setLoading(false);
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-semibold text-slate-800">{isEdit ? 'Edit Customer' : 'New Customer'}</h2>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">First Name *</label>
              <input type="text" value={firstName} onChange={e => setFirstName(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Last Name *</label>
              <input type="text" value={lastName} onChange={e => setLastName(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" required />
            </div>
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
              <Phone className="w-3.5 h-3.5" /> Phone Number *
            </label>
            <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="04XX XXX XXX"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" required />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
              <Mail className="w-3.5 h-3.5" /> Email Address
            </label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
              <MapPin className="w-3.5 h-3.5" /> Address
            </label>
            <input type="text" value={address} onChange={e => setAddress(e.target.value)}
              placeholder="123 Example Street, Ballarat VIC 3350"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
              <StickyNote className="w-3.5 h-3.5" /> Staff Notes
            </label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
              placeholder="Internal notes about this customer..."
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none" />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition">
              {loading ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface SendSmsModalProps {
  customer: Customer;
  onClose: () => void;
}

function SendSmsModal({ customer, onClose }: SendSmsModalProps) {
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const charCount = message.length;
  const smsCount = Math.ceil(charCount / 160) || 1;

  const insertVariable = (v: string) => setMessage(prev => prev + v);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer.phone) { setError('This customer has no phone number.'); return; }
    setSending(true);
    setError('');
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      const finalMessage = message
        .replace(/\{first_name\}/g, customer.first_name)
        .replace(/\{last_name\}/g, customer.last_name);
      const res = await fetch(`${supabaseUrl}/functions/v1/send-sms`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${anonKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: customer.phone, message: finalMessage }),
      });
      const data = await res.json();
      if (!data.success) { setError(data.error || 'Failed to send SMS'); setSending(false); return; }
      setSent(true);
    } catch (e) {
      setError(String(e));
    }
    setSending(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">Send SMS</h2>
            <p className="text-sm text-slate-500">To: {customer.first_name} {customer.last_name} &mdash; {customer.phone}</p>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 py-5">
          {sent ? (
            <div className="flex flex-col items-center justify-center py-8 gap-3">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-green-600" />
              </div>
              <p className="font-semibold text-slate-800">Message sent!</p>
              <p className="text-sm text-slate-500 text-center">Your SMS was delivered to {customer.first_name}.</p>
              <button onClick={onClose} className="mt-2 px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-lg text-sm font-medium transition">
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSend} className="space-y-4">
              {error && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-medium text-slate-700">Message</label>
                  <div className="flex gap-1">
                    {['{first_name}', '{last_name}'].map(v => (
                      <button key={v} type="button" onClick={() => insertVariable(v)}
                        className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded hover:bg-slate-200 transition font-mono">
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  rows={5}
                  placeholder={`Hi ${customer.first_name}, just a message from us...`}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  required
                />
                <div className="flex justify-between mt-1">
                  <p className="text-xs text-slate-400">Variables will be replaced with customer details before sending</p>
                  <p className={`text-xs ${charCount > 160 ? 'text-amber-600' : 'text-slate-400'}`}>
                    {charCount} chars &bull; {smsCount} SMS
                  </p>
                </div>
              </div>
              <div className="bg-slate-50 rounded-lg px-4 py-3 border border-slate-200">
                <p className="text-xs text-slate-500 font-medium mb-1">Preview</p>
                <p className="text-sm text-slate-700 whitespace-pre-wrap">
                  {message
                    ? message.replace(/\{first_name\}/g, customer.first_name).replace(/\{last_name\}/g, customer.last_name)
                    : <span className="text-slate-300 italic">Your message will appear here...</span>
                  }
                </p>
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition">
                  Cancel
                </button>
                <button type="submit" disabled={sending || !message.trim()} className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition">
                  <Send className="w-4 h-4" />
                  {sending ? 'Sending...' : 'Send SMS'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

interface ImportResult {
  imported: number;
  skipped: number;
  total: number;
}

function SquareImportPanel({ onImported }: { onImported: () => void }) {
  const [token, setToken] = useState('');
  const [savedToken, setSavedToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [loadingToken, setLoadingToken] = useState(true);
  const [savingToken, setSavingToken] = useState(false);
  const [tokenSaved, setTokenSaved] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);

  useEffect(() => { loadToken(); }, []);

  const loadToken = async () => {
    setLoadingToken(true);
    const { data } = await supabase.from('settings').select('value').eq('key', 'square_access_token').maybeSingle();
    const val = data?.value || '';
    setToken(val);
    setSavedToken(val);
    if (val) setExpanded(true);
    setLoadingToken(false);
  };

  const handleSaveToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingToken(true);
    setError('');
    const { error: err } = await supabase
      .from('settings')
      .upsert({ key: 'square_access_token', value: token, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    if (err) { setError(err.message); setSavingToken(false); return; }
    setSavedToken(token);
    setSavingToken(false);
    setTokenSaved(true);
    setTimeout(() => setTokenSaved(false), 3000);
  };

  const handleImport = async () => {
    setImporting(true);
    setError('');
    setResult(null);
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      const res = await fetch(`${supabaseUrl}/functions/v1/square-import`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${anonKey}`, 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (!data.success) { setError(data.error || 'Import failed'); } else { setResult(data); onImported(); }
    } catch (e) {
      setError(String(e));
    }
    setImporting(false);
  };

  const isConfigured = !!savedToken;

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <button type="button" onClick={() => setExpanded(v => !v)}
        className="w-full px-5 py-4 flex items-center justify-between hover:bg-slate-50 transition">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 bg-slate-800 rounded flex items-center justify-center flex-shrink-0">
            <span className="text-white text-xs font-bold leading-none">S</span>
          </div>
          <span className="font-semibold text-slate-800 text-sm">Import from Square</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${
            isConfigured ? 'bg-green-50 text-green-700 border-green-200' : 'bg-slate-50 text-slate-500 border-slate-200'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${isConfigured ? 'bg-green-500' : 'bg-slate-300'}`} />
            {isConfigured ? 'Connected' : 'Not connected'}
          </span>
          <span className="text-slate-400 text-xs">{expanded ? '▲' : '▼'}</span>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-5 py-4 space-y-4">
          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {result && (
            <div className="flex items-start gap-2 bg-green-50 border border-green-200 text-green-800 rounded-lg px-4 py-3 text-sm">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>
                Import complete — <strong>{result.imported}</strong> customers synced
                {result.skipped > 0 ? `, ${result.skipped} skipped` : ''} from{' '}
                <strong>{result.total}</strong> Square records.
              </span>
            </div>
          )}
          {loadingToken ? (
            <div className="flex items-center justify-center h-12">
              <div className="w-5 h-5 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <form onSubmit={handleSaveToken} className="space-y-3">
              <div>
                <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
                  <Key className="w-3.5 h-3.5" /> Square Access Token
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showToken ? 'text' : 'password'}
                      value={token}
                      onChange={e => setToken(e.target.value)}
                      placeholder="EAAAlxxxxxxxxxxxxxxxxxxxxxxxxxx"
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono pr-14"
                    />
                    <button type="button" onClick={() => setShowToken(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 transition">
                      {showToken ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <button type="submit" disabled={savingToken}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition flex-shrink-0">
                    {savingToken ? 'Saving...' : tokenSaved ? 'Saved!' : 'Save'}
                  </button>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Find this in your Square Developer Console under Credentials &rarr; Production Access Token
                </p>
              </div>
            </form>
          )}
          {isConfigured && (
            <div className="flex items-center justify-between pt-1 border-t border-slate-100">
              <p className="text-xs text-slate-500">
                Imports names, phone, email &amp; address. Runs again without duplicating existing records.
              </p>
              <button type="button" onClick={handleImport} disabled={importing}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition flex-shrink-0 ml-4">
                <RefreshCw className={`w-4 h-4 ${importing ? 'animate-spin' : ''}`} />
                {importing ? 'Syncing...' : 'Sync Now'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [smsCustomer, setSmsCustomer] = useState<Customer | null>(null);

  useEffect(() => { loadCustomers(); }, []);

  const loadCustomers = async () => {
    setLoading(true);
    const { data } = await supabase.from('customers').select('*').order('first_name');
    setCustomers((data as Customer[]) || []);
    setLoading(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this customer? All their bookings will also be deleted.')) return;
    await supabase.from('customers').delete().eq('id', id);
    loadCustomers();
  };

  const filtered = customers.filter(c =>
    !search || `${c.first_name} ${c.last_name} ${c.phone} ${c.email}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customers</h1>
          <p className="text-slate-500 text-sm mt-0.5">{customers.length} customers on file</p>
        </div>
        <button
          onClick={() => { setEditingCustomer(null); setShowModal(true); }}
          className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </button>
      </div>

      <SquareImportPanel onImported={loadCustomers} />

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name, phone or email..."
          className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 text-center py-16 text-slate-400">
              <User className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No customers found</p>
            </div>
          ) : (
            filtered.map(customer => (
              <div key={customer.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex items-start justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  <div className="w-10 h-10 bg-teal-50 rounded-xl flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-teal-700" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800">{customer.first_name} {customer.last_name}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                      <span className="flex items-center gap-1 text-sm text-slate-500">
                        <Phone className="w-3.5 h-3.5" /> {customer.phone}
                      </span>
                      {customer.email && (
                        <span className="flex items-center gap-1 text-sm text-slate-500">
                          <Mail className="w-3.5 h-3.5" /> {customer.email}
                        </span>
                      )}
                      {customer.address && (
                        <span className="flex items-center gap-1 text-sm text-slate-500">
                          <MapPin className="w-3.5 h-3.5" /> {customer.address}
                        </span>
                      )}
                    </div>
                    {customer.notes && (
                      <p className="text-xs text-slate-400 mt-1.5 italic">{customer.notes}</p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  {customer.phone && (
                    <button
                      onClick={() => setSmsCustomer(customer)}
                      className="text-xs px-3 py-1.5 inline-flex items-center gap-1.5 border border-teal-200 text-teal-700 rounded-lg hover:bg-teal-50 transition"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      SMS
                    </button>
                  )}
                  <button
                    onClick={() => { setEditingCustomer(customer); setShowModal(true); }}
                    className="text-xs px-3 py-1.5 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(customer.id)}
                    className="text-xs px-3 py-1.5 border border-red-100 text-red-500 rounded-lg hover:bg-red-50 transition"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {showModal && (
        <CustomerModal
          customer={editingCustomer}
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); loadCustomers(); }}
        />
      )}

      {smsCustomer && (
        <SendSmsModal
          customer={smsCustomer}
          onClose={() => setSmsCustomer(null)}
        />
      )}
    </div>
  );
}
