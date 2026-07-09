import { Link, useLocation } from 'react-router-dom';

export default function NavBar() {
  const loc = useLocation();
  const isActive = (path: string) => loc.pathname === path ? 'btn-soft' : 'btn-ghost';

  return (
    <nav className="nav-bar">
      <Link to="/" className="nav-brand" style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none' }}>
        <img src="/DD_Logo_Horizontal.png" alt="Logo" style={{ height: '32px', width: 'auto' }} />
      </Link>
      <div className="nav-links">
        <Link to="/" className={`btn btn-sm ${isActive('/')}`}>Schedule</Link>
        <Link to="/clients" className={`btn btn-sm ${isActive('/clients')}`}>Clients</Link>
        <Link to="/settings" className={`btn btn-sm ${isActive('/settings')}`}>Settings</Link>
      </div>
    </nav>
  );
}
