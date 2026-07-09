import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import NavBar from '../components/NavBar';
import { api } from '../utils/api';

export default function SettingsPage() {
  const [searchParams] = useSearchParams();
  const gcalUrl = api.getGoogleAuthUrl();
  const [gcalConnected, setGcalConnected] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    api.request('/auth/google/status').then((d: any) => {
      setGcalConnected(d.connected);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (searchParams.get('connected') === 'google') {
      setGcalConnected(true);
      setToast('Google Calendar connected successfully');
    } else if (searchParams.get('error') === 'google_auth_failed') {
      setToast('Failed to connect Google Calendar');
    } else if (searchParams.get('error') === 'missing_code') {
      setToast('Google OAuth missing authorization code');
    }
  }, [searchParams]);

  return (
    <div>
      <NavBar />
      <div className="page">
        <div className="page-header">
          <h2>Settings</h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {/* Google Calendar */}
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
              <h3>Google Calendar</h3>
              {gcalConnected && <span className="badge badge-success">Connected</span>}
            </div>
            <p className="text-sm text-muted" style={{ marginBottom: 'var(--space-4)' }}>
              Connect your Google Calendar to sync appointments and check availability.
            </p>
            {gcalConnected ? (
              <div className="text-sm" style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <span style={{ color: 'var(--success)', fontWeight: 600 }}>✓ Calendar synced</span>
                <a href={gcalUrl} className="btn btn-ghost btn-sm">Re-connect</a>
              </div>
            ) : (
              <a href={gcalUrl} className="btn btn-primary">
                Connect Google Calendar
              </a>
            )}
          </div>

          {/* GHL */}
          <div className="card">
            <h3 style={{ marginBottom: 'var(--space-3)' }}>GoHighLevel SMS</h3>
            <p className="text-sm text-muted" style={{ marginBottom: 'var(--space-4)' }}>
              Configure your GHL API key and location ID to enable SMS reminders.
            </p>
            <div className="form-group" style={{ marginBottom: 'var(--space-3)' }}>
              <label>API Key</label>
              <input type="password" placeholder="Set via GHL_API_KEY env var" disabled />
            </div>
            <div className="form-group">
              <label>Location ID</label>
              <input type="text" placeholder="Set via GHL_LOCATION_ID env var" disabled />
            </div>
            <div className="text-sm text-muted" style={{ marginTop: 'var(--space-2)' }}>
              These are set server-side via environment variables.
            </div>
          </div>

          {/* Default reminder offsets */}
          <div className="card">
            <h3 style={{ marginBottom: 'var(--space-3)' }}>Default Reminder Timing</h3>
            <p className="text-sm text-muted">
              New appointments default to reminders at 24h, 2h, and 10 minutes before. Adjust per-appointment in the booking panel.
            </p>
          </div>

          {/* Environment info */}
          <div className="card">
            <h3 style={{ marginBottom: 'var(--space-3)' }}>System</h3>
            <div className="text-sm text-muted">
              <div>Reminder scheduler: Runs every 60 seconds</div>
              <div>Database: PostgreSQL</div>
              <div>SMS: GoHighLevel API</div>
            </div>
          </div>
        </div>
      </div>

      {toast && <div className={`toast ${toast.includes('successfully') ? 'success' : 'error'}`}>{toast}</div>}
    </div>
  );
}
