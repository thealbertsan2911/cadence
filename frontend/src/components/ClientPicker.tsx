import { useState, useEffect, useRef } from 'react';
import { api } from '../utils/api';
import { Client } from '../utils/types';

interface Props {
  value: string;
  onChange: (id: string) => void;
}

export default function ClientPicker({ value, onChange }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Client[]>([]);
  const [selected, setSelected] = useState<Client | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value && !selected) {
      api.getClients().then(clients => {
        const c = clients.find((cl: Client) => cl.id === value);
        if (c) {
          setSelected(c);
          setQuery(c.name);
        }
      }).catch(console.error);
    }
  }, [value]);

  useEffect(() => {
    if (query.length > 0 && !selected) {
      api.searchClients(query).then(setResults).catch(console.error);
      setOpen(true);
    } else {
      setResults([]);
    }
  }, [query, selected]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleSelect = (client: Client) => {
    setSelected(client);
    setQuery(client.name);
    onChange(client.id);
    setOpen(false);
  };

  const handleChange = (val: string) => {
    setQuery(val);
    setSelected(null);
    onChange('');
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <input
        type="text"
        value={query}
        onChange={e => handleChange(e.target.value)}
        onFocus={() => { if (query && !selected) setOpen(true); }}
        placeholder="Search clients..."
      />
      {open && results.length > 0 && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          borderRadius: 'var(--radius-sm)',
          boxShadow: 'var(--shadow-md)',
          zIndex: 50,
          maxHeight: '200px',
          overflowY: 'auto',
        }}>
          {results.map(client => (
            <div
              key={client.id}
              style={{
                padding: 'var(--space-2) var(--space-3)',
                cursor: 'pointer',
                borderBottom: '1px solid var(--line)',
                fontSize: 'var(--fs--1)',
              }}
              onClick={() => handleSelect(client)}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--primary-soft)')}
              onMouseLeave={e => (e.currentTarget.style.background = '')}
            >
              <div style={{ fontWeight: 500 }}>{client.name}</div>
              <div className="text-xs text-muted">{client.phone}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
