import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Service } from '../types';
import { Plus, X, Wrench, Clock, DollarSign, ToggleLeft, ToggleRight, AlertCircle } from 'lucide-react';

interface ServiceModalProps {
  service: Service | null;
  onClose: () => void;
  onSaved: () => void;
}

function ServiceModal({ service, onClose, onSaved }: ServiceModalProps) {
  const isEdit = !!service;
  const [name, setName] = useState(service?.name || '');
  const [description, setDescription] = useState(service?.description || '');
  const [durationMinutes, setDurationMinutes] = useState(service?.duration_minutes?.toString() || '60');
  const [price, setPrice] = useState(service?.price?.toString() || '');
  const [isActive, setIsActive] = useState(service?.is_active ?? true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const payload = {
      name,
      description,
      duration_minutes: parseInt(durationMinutes) || 60,
      price: price ? parseFloat(price) : null,
      is_active: isActive,
    };
    const { error: err } = isEdit
      ? await supabase.from('services').update(payload).eq('id', service!.id)
      : await supabase.from('services').insert(payload);
    if (err) { setError(err.message); setLoading(false); return; }
    setLoading(false);
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-semibold text-slate-800">{isEdit ? 'Edit Service' : 'New Service'}</h2>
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
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Service Name *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Description</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
                <Clock className="w-3.5 h-3.5" /> Duration (minutes)
              </label>
              <input
                type="number"
                value={durationMinutes}
                onChange={e => setDurationMinutes(e.target.value)}
                min="15"
                step="15"
                className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1.5">
                <DollarSign className="w-3.5 h-3.5" /> Price (AUD)
              </label>
              <input
                type="number"
                value={price}
                onChange={e => setPrice(e.target.value)}
                min="0"
                step="0.01"
                placeholder="Optional"
                className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
            <div>
              <p className="text-sm font-medium text-slate-700">Active Service</p>
              <p className="text-xs text-slate-400">Inactive services won't appear in new bookings</p>
            </div>
            <button type="button" onClick={() => setIsActive(!isActive)} className="text-teal-700">
              {isActive ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8 text-slate-300" />}
            </button>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition">
              {loading ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);

  useEffect(() => { loadServices(); }, []);

  const loadServices = async () => {
    setLoading(true);
    const { data } = await supabase.from('services').select('*').order('name');
    setServices((data as Service[]) || []);
    setLoading(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this service?')) return;
    await supabase.from('services').delete().eq('id', id);
    loadServices();
  };

  const toggleActive = async (service: Service) => {
    await supabase.from('services').update({ is_active: !service.is_active }).eq('id', service.id);
    loadServices();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Services</h1>
          <p className="text-slate-500 text-sm mt-0.5">{services.filter(s => s.is_active).length} active services</p>
        </div>
        <button
          onClick={() => { setEditingService(null); setShowModal(true); }}
          className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Service
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {services.length === 0 ? (
            <div className="col-span-2 bg-white rounded-xl border border-slate-200 text-center py-16 text-slate-400">
              <Wrench className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No services configured</p>
            </div>
          ) : (
            services.map(service => (
              <div key={service.id} className={`bg-white rounded-xl border shadow-sm p-5 ${service.is_active ? 'border-slate-200' : 'border-slate-100 opacity-60'}`}>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${service.is_active ? 'bg-teal-50' : 'bg-slate-100'}`}>
                      <Wrench className={`w-4 h-4 ${service.is_active ? 'text-teal-700' : 'text-slate-400'}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 text-sm">{service.name}</p>
                      {!service.is_active && (
                        <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">Inactive</span>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <button
                      onClick={() => { setEditingService(service); setShowModal(true); }}
                      className="text-xs px-2.5 py-1.5 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(service.id)}
                      className="text-xs px-2.5 py-1.5 border border-red-100 text-red-500 rounded-lg hover:bg-red-50 transition"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {service.description && (
                  <p className="text-xs text-slate-500 mb-3 leading-relaxed">{service.description}</p>
                )}

                <div className="flex items-center justify-between">
                  <div className="flex gap-3">
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="w-3.5 h-3.5" /> {service.duration_minutes} min
                    </span>
                    {service.price && (
                      <span className="flex items-center gap-1 text-xs text-teal-700 font-medium">
                        <DollarSign className="w-3.5 h-3.5" /> ${service.price.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => toggleActive(service)}
                    className="text-sm"
                    title={service.is_active ? 'Deactivate' : 'Activate'}
                  >
                    {service.is_active
                      ? <ToggleRight className="w-6 h-6 text-teal-600" />
                      : <ToggleLeft className="w-6 h-6 text-slate-300" />
                    }
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {showModal && (
        <ServiceModal
          service={editingService}
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); loadServices(); }}
        />
      )}
    </div>
  );
}
