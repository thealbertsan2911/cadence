import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import NavBar from '../components/NavBar';
import { api } from '../utils/api';
import { Client, Appointment, Reminder } from '../utils/types';

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [client, setClient] = useState<Client | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      api.getClient(id),
      api.getClientReminders(id),
    ]).then(([clientData, remindersData]) => {
      setClient(clientData);
      setReminders(remindersData);
    }).catch(console.error)
    .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!client) return;
    // Get appointments in a broad range
    const from = new Date(0).toISOString();
    const to = new Date('2100-01-01').toISOString();
    api.getAppointments(from, to).then(all => {
      const filtered = all.filter((a: any) => a.client_id === client.id);
      setAppointments(filtered);
    }).catch(console.error);
  }, [client]);

  const statusBadge = (status: string) => {
    const cls = status === 'sent' ? 'badge-success' : status === 'pending' ? 'badge-pending' : status === 'failed' ? 'badge-error' : 'badge-cancelled';
    return <span className={`badge ${cls}`}>{status}</span>;
  };

  if (loading) return <div><NavBar /><div className="page"><div className="text-center text-muted" style={{ padding: 'var(--space-12)' }}>Loading...</div></div></div>;

  if (!client) return <div><NavBar /><div className="page"><div className="text-center text-muted">Client not found</div></div></div>;

  return (
    <div>
      <NavBar />
      <div className="page">
        <Link to="/clients" className="text-sm text-muted" style={{ display: 'block', marginBottom: 'var(--space-4)' }}>
          &larr; Back to Clients
        </Link>

        {/* Profile */}
        <div className="card" style={{ marginBottom: 'var(--space-6)' }}>
          <h2 style={{ marginBottom: 'var(--space-3)' }}>{client.name}</h2>
          <div style={{ display: 'flex', gap: 'var(--space-6)', fontSize: 'var(--fs--1)', color: 'var(--text-muted)' }}>
            <div><strong style={{ color: 'var(--text)' }}>Phone:</strong> {client.phone}</div>
            <div><strong style={{ color: 'var(--text)' }}>Email:</strong> {client.email || '—'}</div>
            <div><strong style={{ color: 'var(--text)' }}>Since:</strong> {format(parseISO(client.created_at), 'MMM d, yyyy')}</div>
          </div>
          {client.notes && <div className="text-sm" style={{ marginTop: 'var(--space-3)' }}>{client.notes}</div>}
        </div>

        {/* Appointment history */}
        <h3 style={{ marginBottom: 'var(--space-3)' }}>Appointment History</h3>
        {appointments.length === 0 ? (
          <div className="card text-sm text-muted" style={{ padding: 'var(--space-6)' }}>No appointments yet.</div>
        ) : (
          <div className="card" style={{ padding: 0, marginBottom: 'var(--space-6)', overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--fs--1)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left' }}>
                  <th style={{ padding: 'var(--space-2) var(--space-3)' }}>Date</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)' }}>Time</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)' }}>Service</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)' }}>Recurrence</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map(a => (
                  <tr key={a.id} style={{ borderBottom: '1px solid var(--line)' }}>
                    <td style={{ padding: 'var(--space-2) var(--space-3)' }}>{format(parseISO(a.start_ts), 'MMM d, yyyy')}</td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)' }} className="tabular">{format(parseISO(a.start_ts), 'h:mm a')}</td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)' }}>{a.service_name || '—'}</td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)' }}>{a.recurrence && a.recurrence !== 'none' ? a.recurrence : 'Once'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Reminder log */}
        <h3 style={{ marginBottom: 'var(--space-3)' }}>Reminder Log</h3>
        {reminders.length === 0 ? (
          <div className="card text-sm text-muted" style={{ padding: 'var(--space-6)' }}>No reminders sent yet.</div>
        ) : (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--fs--1)' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line)', textAlign: 'left' }}>
                  <th style={{ padding: 'var(--space-2) var(--space-3)' }}>Send At</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)' }}>For</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)' }}>Service</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)' }}>Status</th>
                  <th style={{ padding: 'var(--space-2) var(--space-3)' }}>Message ID</th>
                </tr>
              </thead>
              <tbody>
                {reminders.map(r => (
                  <tr key={r.id} style={{ borderBottom: '1px solid var(--line)' }}>
                    <td style={{ padding: 'var(--space-2) var(--space-3)' }} className="tabular">
                      {format(parseISO(r.send_at), 'MMM d, h:mm a')}
                    </td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)' }}>{r.appointment_title || '—'}</td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)' }}>{r.service_name || '—'}</td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)' }}>{statusBadge(r.status)}</td>
                    <td style={{ padding: 'var(--space-2) var(--space-3)', fontFamily: 'monospace', fontSize: 'var(--fs--2)' }}>
                      {r.ghl_message_id || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
