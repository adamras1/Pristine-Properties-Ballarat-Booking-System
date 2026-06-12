import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { MessageTemplate } from '../types';
import { Plus, X, Send, MessageSquare, Star, AlertCircle, Info, CheckCircle2, Phone, Key, Hash, FlaskConical, Mail } from 'lucide-react';

interface TemplateModalProps {
  template: MessageTemplate | null;
  onClose: () => void;
  onSaved: () => void;
}

function TemplateModal({ template, onClose, onSaved }: TemplateModalProps) {
  const isEdit = !!template;
  const [name, setName] = useState(template?.name || '');
  const [type, setType] = useState<'confirmation' | 'reminder'>(template?.type || 'confirmation');
  const [templateText, setTemplateText] = useState(template?.template || '');
  const [isDefault, setIsDefault] = useState(template?.is_default || false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const insertVariable = (v: string) => setTemplateText(prev => prev + v);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (isDefault) {
      await supabase.from('message_templates').update({ is_default: false }).eq('type', type);
    }

    const payload = { name, type, template: templateText, is_default: isDefault };
    const { error: err } = isEdit
      ? await supabase.from('message_templates').update(payload).eq('id', template!.id)
      : await supabase.from('message_templates').insert(payload);
    if (err) { setError(err.message); setLoading(false); return; }
    setLoading(false);
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-semibold text-slate-800">{isEdit ? 'Edit Template' : 'New Template'}</h2>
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

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Template Name *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Standard Confirmation"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Message Type *</label>
            <div className="grid grid-cols-2 gap-3">
              {(['confirmation', 'reminder'] as const).map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`flex items-center gap-2 p-3 rounded-lg border-2 text-sm font-medium transition ${
                    type === t ? 'border-teal-600 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {t === 'confirmation' ? <Send className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
                  {t === 'confirmation' ? 'Confirmation' : 'Reminder'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-medium text-slate-700">Message Text *</label>
              <div className="flex gap-1 flex-wrap justify-end">
                {['{first_name}', '{last_name}', '{day}', '{service}'].map(v => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => insertVariable(v)}
                    className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded hover:bg-slate-200 transition font-mono"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              value={templateText}
              onChange={e => setTemplateText(e.target.value)}
              rows={5}
              placeholder="Write your message here..."
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
              required
            />
            <p className="text-xs text-slate-400 mt-1">Click variables above to insert them at cursor position</p>
          </div>

          <div
            onClick={() => setIsDefault(!isDefault)}
            className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition ${isDefault ? 'border-amber-300 bg-amber-50' : 'border-slate-200 hover:border-slate-300'}`}
          >
            <Star className={`w-4 h-4 flex-shrink-0 ${isDefault ? 'text-amber-500 fill-amber-400' : 'text-slate-300'}`} />
            <div>
              <p className={`text-sm font-medium ${isDefault ? 'text-amber-800' : 'text-slate-700'}`}>Set as default template</p>
              <p className="text-xs text-slate-400">This template will be pre-filled when creating new bookings</p>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition">
              {loading ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Template'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface SmsSettings {
  twilio_account_sid: string;
  twilio_auth_token: string;
  twilio_from_number: string;
}

function SmsSettingsPanel() {
  const [settings, setSettings] = useState<SmsSettings>({
    twilio_account_sid: '',
    twilio_auth_token: '',
    twilio_from_number: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [testPhone, setTestPhone] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('settings')
      .select('key, value')
      .in('key', ['twilio_account_sid', 'twilio_auth_token', 'twilio_from_number']);
    if (data) {
      const map: Record<string, string> = {};
      for (const row of data) map[row.key] = row.value;
      setSettings({
        twilio_account_sid: map['twilio_account_sid'] || '',
        twilio_auth_token: map['twilio_auth_token'] || '',
        twilio_from_number: map['twilio_from_number'] || '',
      });
    }
    setLoading(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);

    const updates = [
      { key: 'twilio_account_sid', value: settings.twilio_account_sid },
      { key: 'twilio_auth_token', value: settings.twilio_auth_token },
      { key: 'twilio_from_number', value: settings.twilio_from_number },
    ];

    for (const update of updates) {
      const { error: err } = await supabase
        .from('settings')
        .upsert({ key: update.key, value: update.value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (err) { setError(err.message); setSaving(false); return; }
    }

    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const isConfigured = settings.twilio_account_sid && settings.twilio_auth_token && settings.twilio_from_number;

  const handleTest = async () => {
    if (!testPhone.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      const res = await fetch(`${supabaseUrl}/functions/v1/send-sms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${anonKey}`,
        },
        body: JSON.stringify({
          phone: testPhone.trim(),
          message: 'Test SMS from your booking system — SMS is working correctly!',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setTestResult({ ok: true, message: `SMS sent successfully! Twilio SID: ${data.sid}` });
      } else {
        setTestResult({ ok: false, message: data.error || 'Unknown error from Twilio' });
      }
    } catch (e) {
      setTestResult({ ok: false, message: String(e) });
    }
    setTesting(false);
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-center justify-center h-32">
        <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Phone className="w-4 h-4 text-teal-600" />
          <h2 className="font-semibold text-slate-800">Twilio SMS Credentials</h2>
        </div>
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${
          isConfigured
            ? 'bg-green-50 text-green-700 border-green-200'
            : 'bg-amber-50 text-amber-700 border-amber-200'
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${isConfigured ? 'bg-green-500' : 'bg-amber-400'}`} />
          {isConfigured ? 'Configured' : 'Not configured'}
        </span>
      </div>

      <form onSubmit={handleSave} className="px-5 py-5 space-y-4">
        {!isConfigured && (
          <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-4 py-3 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">SMS is not yet set up</p>
              <p className="mt-0.5">Enter your Twilio Account SID, Auth Token, and From Number below, then click <strong>Save Credentials</strong>. You can find these at <strong>console.twilio.com</strong>.</p>
            </div>
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {saved && (
          <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 rounded-lg px-4 py-3 text-sm">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>SMS credentials saved successfully</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
              <Hash className="w-3.5 h-3.5" /> Account SID
            </label>
            <input
              type="text"
              value={settings.twilio_account_sid}
              onChange={e => setSettings(s => ({ ...s, twilio_account_sid: e.target.value }))}
              placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
              <Phone className="w-3.5 h-3.5" /> From Number
            </label>
            <input
              type="text"
              value={settings.twilio_from_number}
              onChange={e => setSettings(s => ({ ...s, twilio_from_number: e.target.value }))}
              placeholder="+61400000000"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
            />
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
            <Key className="w-3.5 h-3.5" /> Auth Token
          </label>
          <div className="relative">
            <input
              type={showToken ? 'text' : 'password'}
              value={settings.twilio_auth_token}
              onChange={e => setSettings(s => ({ ...s, twilio_auth_token: e.target.value }))}
              placeholder="Your Twilio Auth Token"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono pr-20"
            />
            <button
              type="button"
              onClick={() => setShowToken(v => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 transition"
            >
              {showToken ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <p className="text-xs text-slate-400">
            Get your credentials from{' '}
            <span className="font-medium text-slate-500">console.twilio.com</span>
          </p>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition"
          >
            {saving ? 'Saving...' : 'Save Credentials'}
          </button>
        </div>

        {isConfigured && (
          <div className="border-t border-slate-100 pt-4 space-y-3">
            <p className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4 text-slate-400" /> Send a test SMS
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={testPhone}
                onChange={e => { setTestPhone(e.target.value); setTestResult(null); }}
                placeholder="+61400000000"
                className="flex-1 px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono"
              />
              <button
                type="button"
                onClick={handleTest}
                disabled={testing || !testPhone.trim()}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition whitespace-nowrap"
              >
                {testing ? 'Sending...' : 'Send Test'}
              </button>
            </div>
            {testResult && (
              <div className={`flex items-start gap-2 rounded-lg px-4 py-3 text-sm border ${testResult.ok ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
                {testResult.ok ? <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
        )}
      </form>
    </div>
  );
}

interface EmailSettings {
  resend_api_key: string;
  email_from_address: string;
  email_from_name: string;
}

function EmailSettingsPanel() {
  const [settings, setSettings] = useState<EmailSettings>({
    resend_api_key: '',
    email_from_address: '',
    email_from_name: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => { loadSettings(); }, []);

  const loadSettings = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('settings')
      .select('key, value')
      .in('key', ['resend_api_key', 'email_from_address', 'email_from_name']);
    if (data) {
      const map: Record<string, string> = {};
      for (const row of data) map[row.key] = row.value;
      setSettings({
        resend_api_key: map['resend_api_key'] || '',
        email_from_address: map['email_from_address'] || '',
        email_from_name: map['email_from_name'] || '',
      });
    }
    setLoading(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    const updates = [
      { key: 'resend_api_key', value: settings.resend_api_key },
      { key: 'email_from_address', value: settings.email_from_address },
      { key: 'email_from_name', value: settings.email_from_name },
    ];
    for (const update of updates) {
      const { error: err } = await supabase
        .from('settings')
        .upsert({ key: update.key, value: update.value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (err) { setError(err.message); setSaving(false); return; }
    }
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const isConfigured = settings.resend_api_key && settings.email_from_address;

  const handleTest = async () => {
    if (!testEmail.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      const res = await fetch(`${supabaseUrl}/functions/v1/send-sms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${anonKey}` },
        body: JSON.stringify({ email: testEmail.trim(), message: 'Test email from your booking system — email notifications are working correctly!' }),
      });
      const data = await res.json();
      setTestResult({ ok: data.success, message: data.success ? 'Test email sent successfully!' : (data.error || 'Unknown error') });
    } catch (e) {
      setTestResult({ ok: false, message: String(e) });
    }
    setTesting(false);
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-center justify-center h-32">
        <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Mail className="w-4 h-4 text-teal-600" />
          <h2 className="font-semibold text-slate-800">Email Fallback (Resend)</h2>
        </div>
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${
          isConfigured ? 'bg-green-50 text-green-700 border-green-200' : 'bg-amber-50 text-amber-700 border-amber-200'
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${isConfigured ? 'bg-green-500' : 'bg-amber-400'}`} />
          {isConfigured ? 'Configured' : 'Not configured'}
        </span>
      </div>

      <form onSubmit={handleSave} className="px-5 py-5 space-y-4">
        {!isConfigured && (
          <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-4 py-3 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Email sending is not set up</p>
              <p className="mt-0.5">Customers without a phone number will not receive any notifications until you add a Resend API key below. Get a free key at <a href="https://resend.com" target="_blank" rel="noopener noreferrer" className="underline font-semibold">resend.com</a>.</p>
            </div>
          </div>
        )}
        <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg px-4 py-3 text-sm">
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p>When a customer has <strong>no phone number</strong> but has an email address, confirmations and reminders are sent by email instead of SMS.</p>
            <p>Only the <strong>API Key</strong> is required. From address is optional (defaults to Resend's test sender if left blank).</p>
          </div>
        </div>
        {error && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {saved && (
          <div className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 rounded-lg px-4 py-3 text-sm">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>Email settings saved successfully</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
              <Mail className="w-3.5 h-3.5" /> From Email Address
            </label>
            <input
              type="email"
              value={settings.email_from_address}
              onChange={e => setSettings(s => ({ ...s, email_from_address: e.target.value }))}
              placeholder="bookings@yourdomain.com"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
              <Mail className="w-3.5 h-3.5" /> From Name
            </label>
            <input
              type="text"
              value={settings.email_from_name}
              onChange={e => setSettings(s => ({ ...s, email_from_name: e.target.value }))}
              placeholder="Pristine Properties Ballarat"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
            <Key className="w-3.5 h-3.5" /> Resend API Key
          </label>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={settings.resend_api_key}
              onChange={e => setSettings(s => ({ ...s, resend_api_key: e.target.value }))}
              placeholder="re_xxxxxxxxxxxxxxxxxxxx"
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono pr-20"
            />
            <button
              type="button"
              onClick={() => setShowKey(v => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 transition"
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <p className="text-xs text-slate-400">Get a free API key from <span className="font-medium text-slate-500">resend.com</span></p>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>

        {isConfigured && (
          <div className="border-t border-slate-100 pt-4 space-y-3">
            <p className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4 text-slate-400" /> Send a test email
            </p>
            <div className="flex gap-2">
              <input
                type="email"
                value={testEmail}
                onChange={e => { setTestEmail(e.target.value); setTestResult(null); }}
                placeholder="test@example.com"
                className="flex-1 px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <button
                type="button"
                onClick={handleTest}
                disabled={testing || !testEmail.trim()}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition whitespace-nowrap"
              >
                {testing ? 'Sending...' : 'Send Test'}
              </button>
            </div>
            {testResult && (
              <div className={`flex items-start gap-2 rounded-lg px-4 py-3 text-sm border ${testResult.ok ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
                {testResult.ok ? <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
        )}
      </form>
    </div>
  );
}

export default function MessagesPage() {
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<MessageTemplate | null>(null);

  useEffect(() => { loadTemplates(); }, []);

  const loadTemplates = async () => {
    setLoading(true);
    const { data } = await supabase.from('message_templates').select('*').order('type').order('created_at');
    setTemplates((data as MessageTemplate[]) || []);
    setLoading(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this message template?')) return;
    await supabase.from('message_templates').delete().eq('id', id);
    loadTemplates();
  };

  const confirmations = templates.filter(t => t.type === 'confirmation');
  const reminders = templates.filter(t => t.type === 'reminder');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Messages & SMS</h1>
          <p className="text-slate-500 text-sm mt-0.5">Configure SMS credentials and message templates</p>
        </div>
        <button
          onClick={() => { setEditingTemplate(null); setShowModal(true); }}
          className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Template
        </button>
      </div>

      <SmsSettingsPanel />

      <EmailSettingsPanel />

      <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-4 flex gap-3">
        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-blue-800 space-y-1">
          <p><strong>How messaging works:</strong></p>
          <p>• <strong>Confirmation</strong> — sent instantly when a booking is created</p>
          <p>• <strong>Reminder</strong> — sent automatically at 11:00am the day before the appointment</p>
          <p>• Customers with a phone number receive SMS. Customers with <em>no phone</em> but an email address receive the message by email instead</p>
          <p>• Use variables: <code className="bg-blue-100 px-1 rounded font-mono text-xs">{'{first_name}'}</code> <code className="bg-blue-100 px-1 rounded font-mono text-xs">{'{day}'}</code> <code className="bg-blue-100 px-1 rounded font-mono text-xs">{'{service}'}</code></p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Send className="w-4 h-4 text-teal-600" />
              <h2 className="font-semibold text-slate-800">Confirmation Messages</h2>
              <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">Sent instantly on booking</span>
            </div>
            <div className="space-y-3">
              {confirmations.length === 0 ? (
                <p className="text-sm text-slate-400 bg-white border border-slate-200 rounded-xl px-5 py-6 text-center">No confirmation templates — add one above</p>
              ) : (
                confirmations.map(t => (
                  <div key={t.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-slate-800 text-sm">{t.name}</p>
                        {t.is_default && (
                          <span className="flex items-center gap-1 text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
                            <Star className="w-3 h-3 fill-amber-400" /> Default
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => { setEditingTemplate(t); setShowModal(true); }}
                          className="text-xs px-3 py-1.5 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(t.id)}
                          className="text-xs px-3 py-1.5 border border-red-100 text-red-500 rounded-lg hover:bg-red-50 transition"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 rounded-lg px-3 py-2.5">{t.template}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-3">
              <MessageSquare className="w-4 h-4 text-blue-600" />
              <h2 className="font-semibold text-slate-800">Reminder Messages</h2>
              <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">Sent at 11am the day before</span>
            </div>
            <div className="space-y-3">
              {reminders.length === 0 ? (
                <p className="text-sm text-slate-400 bg-white border border-slate-200 rounded-xl px-5 py-6 text-center">No reminder templates — add one above</p>
              ) : (
                reminders.map(t => (
                  <div key={t.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-slate-800 text-sm">{t.name}</p>
                        {t.is_default && (
                          <span className="flex items-center gap-1 text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
                            <Star className="w-3 h-3 fill-amber-400" /> Default
                          </span>
                        )}
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => { setEditingTemplate(t); setShowModal(true); }}
                          className="text-xs px-3 py-1.5 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(t.id)}
                          className="text-xs px-3 py-1.5 border border-red-100 text-red-500 rounded-lg hover:bg-red-50 transition"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 rounded-lg px-3 py-2.5">{t.template}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <TemplateModal
          template={editingTemplate}
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); loadTemplates(); }}
        />
      )}
    </div>
  );
}
