import { useState, useEffect, useRef } from 'react';
import { format, addMinutes, parseISO } from 'date-fns';
import { api } from '../utils/api';
import { Client, Service } from '../utils/types';
import ClientPicker from './ClientPicker';

interface Props {
  editAppointment?: any;
  selectedSlot: { start: Date; end: Date } | null;
  onClose: () => void;
  onSaved: () => void;
}

const DEFAULT_REMINDER_OFFSETS = [1440, 120, 10];
const REMINDER_LABELS: Record<number, string> = {
  1440: '24h before',
  120: '2h before',
  60: '1h before',
  30: '30m before',
  10: '10m before',
};

export default function BookingPanel({ editAppointment, selectedSlot, onClose, onSaved }: Props) {
  const [clientId, setClientId] = useState(editAppointment?.client_id || '');
  const [serviceId, setServiceId] = useState(editAppointment?.service_id || '');
  const [startTs, setStartTs] = useState(
    editAppointment?.start_ts
      ? format(parseISO(editAppointment.start_ts), "yyyy-MM-dd'T'HH:mm")
      : selectedSlot
        ? format(selectedSlot.start, "yyyy-MM-dd'T'HH:mm")
        : ''
  );
  const [durationMin, setDurationMin] = useState(editAppointment?.duration_min || 60);
  const [recurrence, setRecurrence] = useState(editAppointment?.recurrence || 'none');
  const [recurrenceCount, setRecurrenceCount] = useState(editAppointment?.recurrence_count || 4);
  const [untilDate, setUntilDate] = useState(editAppointment?.until_date || '');
  const [note, setNote] = useState(editAppointment?.note || '');
  const [title, setTitle] = useState(editAppointment?.title || '');
  const [reminderOffsets, setReminderOffsets] = useState<number[]>(
    editAppointment?.reminder_rules?.map((r: any) => r.offset_min) || DEFAULT_REMINDER_OFFSETS
  );
  const [services, setServices] = useState<Service[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.getServices().then(setServices).catch(console.error);
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  // When service changes, update duration
  useEffect(() => {
    const svc = services.find(s => s.id === serviceId);
    if (svc && !editAppointment) {
      setDurationMin(svc.duration_min);
    }
  }, [serviceId, services, editAppointment]);

  const toggleReminder = (offset: number) => {
    setReminderOffsets(prev =>
      prev.includes(offset) ? prev.filter(o => o !== offset) : [...prev, offset].sort((a, b) => b - a)
    );
  };

  const occurrencesCount = recurrence === 'none'
    ? 1
    : recurrenceCount || 4;

  const totalReminders = occurrencesCount * reminderOffsets.length;

  const handleSave = async () => {
    if (!clientId) { setError('Please select a client'); return; }
    if (!startTs) { setError('Please select a start time'); return; }
    if (!serviceId && !durationMin) { setError('Please select a service or set duration'); return; }

    setSaving(true);
    setError('');

    try {
      const data = {
        client_id: clientId,
        service_id: serviceId || null,
        title: title || undefined,
        start_ts: new Date(startTs).toISOString(),
        duration_min: durationMin,
        recurrence: recurrence === 'none' ? 'none' : recurrence,
        recurrence_count: recurrence === 'none' ? undefined : recurrenceCount,
        until_date: untilDate || undefined,
        note: note || undefined,
        reminder_offsets: reminderOffsets,
      };

      if (editAppointment) {
        await api.updateAppointment(editAppointment.id, data);
        setToast('Appointment updated');
      } else {
        await api.createAppointment(data);
        setToast('Appointment created');
      }
      setTimeout(onSaved, 500);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editAppointment) return;
    if (!confirm('Delete this appointment? This will cancel all reminders.')) return;

    setSaving(true);
    try {
      await api.deleteAppointment(editAppointment.id);
      setToast('Appointment deleted');
      setTimeout(onSaved, 500);
    } catch (err: any) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="side-panel" ref={panelRef}>
        <div style={{ padding: 'var(--space-6)', display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3>{editAppointment ? 'Edit Appointment' : 'New Appointment'}</h3>
            <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
          </div>

          {/* Client picker */}
          <div className="form-group">
            <label>Client</label>
            <ClientPicker value={clientId} onChange={setClientId} />
          </div>

          {/* Title */}
          <div className="form-group">
            <label>Title (optional)</label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Facial + Consultation"
            />
          </div>

          {/* Service */}
          <div className="form-group">
            <label>Service</label>
            <select value={serviceId} onChange={e => setServiceId(e.target.value)}>
              <option value="">Custom duration...</option>
              {services.map(s => (
                <option key={s.id} value={s.id}>{s.name} ({s.duration_min}min)</option>
              ))}
            </select>
          </div>

          {/* Start time */}
          <div className="form-group">
            <label>Start Time</label>
            <input
              type="datetime-local"
              value={startTs}
              onChange={e => setStartTs(e.target.value)}
            />
          </div>

          {/* Duration */}
          <div className="form-group">
            <label>Duration (min)</label>
            <input
              type="number"
              value={durationMin}
              onChange={e => setDurationMin(Number(e.target.value))}
              min={15}
              step={15}
            />
          </div>

          {/* Recurrence */}
          <div className="form-group">
            <label>Repeats</label>
            <select value={recurrence} onChange={e => setRecurrence(e.target.value)}>
              <option value="none">Does not repeat</option>
              <option value="weekly">Weekly</option>
              <option value="fortnightly">Every 2 weeks</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>

          {recurrence !== 'none' && (
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Occurrences</label>
                <input
                  type="number"
                  value={recurrenceCount}
                  onChange={e => setRecurrenceCount(Number(e.target.value))}
                  min={1}
                  max={52}
                />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label>Until (optional)</label>
                <input
                  type="date"
                  value={untilDate}
                  onChange={e => setUntilDate(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Reminder offsets */}
          <div className="form-group">
            <label>SMS Reminders</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-1)' }}>
              {Object.entries(REMINDER_LABELS).map(([offset, label]) => (
                <span
                  key={offset}
                  className={`reminder-tag ${reminderOffsets.includes(Number(offset)) ? '' : 'text-muted'}`}
                  style={{
                    opacity: reminderOffsets.includes(Number(offset)) ? 1 : 0.4,
                    textDecoration: reminderOffsets.includes(Number(offset)) ? 'none' : 'line-through',
                  }}
                  onClick={() => toggleReminder(Number(offset))}
                >
                  {label}
                </span>
              ))}
            </div>
            {recurrence !== 'none' && (
              <div className="text-sm text-muted" style={{ marginTop: 'var(--space-1)' }}>
                {occurrencesCount} occurrences × {reminderOffsets.length} reminders = <strong>{totalReminders}</strong> total SMS
              </div>
            )}
          </div>

          {/* Note */}
          <div className="form-group">
            <label>Note</label>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              rows={3}
              placeholder="Any special notes..."
            />
          </div>

          {/* Error */}
          {error && <div className="badge badge-error" style={{ padding: 'var(--space-2)' }}>{error}</div>}

          {/* Actions */}
          <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-2)' }}>
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : editAppointment ? 'Save Changes' : 'Book & Sync'}
            </button>
            {editAppointment && (
              <button className="btn btn-danger" onClick={handleDelete} disabled={saving}>
                Delete
              </button>
            )}
          </div>
        </div>
      </div>

      {toast && (
        <div className={`toast ${toast.includes('fail') ? 'error' : 'success'}`}>
          {toast}
        </div>
      )}
    </>
  );
}
