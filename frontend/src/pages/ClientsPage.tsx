import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import NavBar from '../components/NavBar';
import { api } from '../utils/api';
import { Client } from '../utils/types';

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [csvText, setCsvText] = useState('');
  const [importResult, setImportResult] = useState<any>(null);
  const [toast, setToast] = useState('');

  const loadClients = () => {
    api.getClients().then(setClients).catch(console.error);
  };

  useEffect(loadClients, []);

  const handleCreate = async () => {
    if (!name || !phone) return;
    try {
      await api.createClient({ name, phone, email: email || undefined });
      setToast('Client created');
      setName('');
      setPhone('');
      setEmail('');
      setShowAdd(false);
      loadClients();
    } catch (err: any) {
      setToast(`Error: ${err.message}`);
    }
  };

  const handleImport = async () => {
    if (!csvText) return;
    try {
      const result = await api.importClients(csvText);
      setImportResult(result);
      setToast(`Imported ${result.imported} of ${result.total} clients`);
      setShowImport(false);
      loadClients();
    } catch (err: any) {
      setToast(`Error: ${err.message}`);
    }
  };

  return (
    <div>
      <NavBar />
      <div className="page">
        <div className="page-header">
          <h2>Clients</h2>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <button className="btn btn-soft" onClick={() => setShowImport(true)}>Import CSV</button>
            <button className="btn btn-primary" onClick={() => setShowAdd(true)}>Add Client</button>
          </div>
        </div>

        {/* Add client form */}
        {showAdd && (
          <div className="card" style={{ marginBottom: 'var(--space-6)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Name</label>
                  <input value={name} onChange={e => setName(e.target.value)} placeholder="Full name" />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Phone</label>
                  <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+1234567890" />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Email</label>
                  <input value={email} onChange={e => setEmail(e.target.value)} placeholder="email@example.com" />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <button className="btn btn-primary" onClick={handleCreate}>Save</button>
                <button className="btn btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
              </div>
            </div>
          </div>
        )}

        {/* CSV import */}
        {showImport && (
          <div className="card" style={{ marginBottom: 'var(--space-6)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <h4>Import Clients from CSV</h4>
              <div className="text-sm text-muted">
                Columns: <code>name</code>, <code>phone</code>, <code>email</code>, <code>notes</code>
              </div>
              <textarea
                value={csvText}
                onChange={e => setCsvText(e.target.value)}
                rows={6}
                placeholder={`name,phone,email\nJane Doe,+12025551234,jane@example.com\nJohn Smith,+12025555678,john@example.com`}
              />
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <button className="btn btn-primary" onClick={handleImport}>Import</button>
                <button className="btn btn-ghost" onClick={() => setShowImport(false)}>Cancel</button>
              </div>
              {importResult && (
                <div className="text-sm">
                  Imported {importResult.imported} / {importResult.total}
                  {importResult.errors.length > 0 && (
                    <div className="text-xs text-muted">{importResult.errors.join(', ')}</div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Client list */}
        {clients.length === 0 ? (
          <div className="card text-center text-muted" style={{ padding: 'var(--space-12)' }}>
            No clients yet. Add one or import a CSV.
          </div>
        ) : (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {clients.map(client => (
              <Link key={client.id} to={`/clients/${client.id}`} className="client-row">
                <div>
                  <div style={{ fontWeight: 500 }}>{client.name}</div>
                  <div className="text-sm text-muted">{client.phone}</div>
                </div>
                <div className="text-sm text-muted">{client.email || ''}</div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {toast && <div className={`toast ${toast.includes('Error') ? 'error' : 'success'}`}>{toast}</div>}
    </div>
  );
}
