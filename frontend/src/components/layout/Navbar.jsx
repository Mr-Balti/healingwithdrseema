import { useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Menu, X, Search } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';
import { homeFor } from '../../utils/roles.js';
import Button from '../common/Button.jsx';
import TrackStatusModal from '../common/TrackStatusModal.jsx';
import { useSettings } from '../../context/SettingsContext.jsx';

export function Logo() {
  const { settings } = useSettings();
  return (
    <Link to="/" className="logo" aria-label="Dr. Seema Psychological Consultancy home">
      <span className="logo-mark">
        <img
          src="/images/logo.webp"
          alt=""
          aria-hidden="true"
          decoding="async"
          onError={(e) => { e.currentTarget.parentElement.style.display = 'none'; }}
        />
      </span>
      <span className="logo-divider" aria-hidden="true" />
      <span className="logo-text">
        <span className="logo-name">{settings.clinicName || 'Dr. Seema'}</span>
        <span className="logo-sub"><span className="logo-dot" />{settings.consultantTitle || 'Psychological Consultant'}</span>
      </span>
    </Link>
  );
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const showMobileBook = !/^(\/(admin|dashboard|therapist|book|login|register|checkout))/.test(pathname);
  const close = () => setOpen(false);
  
  const links = [
    ['/', 'Home'],
    ['/about', 'About Dr. Seema'],
    ['/services', 'Services'],
    ['/contact', 'Contact & Feedback'],
  ];

  const onLogout = async () => { close(); await logout(); navigate('/'); };

  return (
    <>
      {settings.announcementEnabled && settings.announcementText && (
        <div className="announcement-bar" role="note">{settings.announcementText}</div>
      )}
      <header className="navbar">
        <div className="container navbar-inner">
          <Logo />
          <button className="nav-toggle" aria-expanded={open} aria-controls="nav-links" onClick={() => setOpen(!open)}>
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}<span className="sr-only">Menu</span>
          </button>
          <nav aria-label="Main">
            <ul id="nav-links" className={`nav-links ${open ? 'open' : ''}`}>
              {links.map(([to, label]) => (
                <li key={to}><NavLink to={to} end={to === '/'} onClick={close}>{label}</NavLink></li>
              ))}

              {/* Track Status Button in Navbar */}
              <li>
                <button type="button" className="nav-track" onClick={() => { close(); setTrackOpen(true); }}>
                  <Search size={15} color="var(--teal-strong)" /> {settings.trackButtonText || 'Track Status'}
                </button>
              </li>

              {user ? (
                <>
                  <li><NavLink to={homeFor(user.role)} onClick={close}>My dashboard</NavLink></li>
                  <li><Button variant="secondary" size="sm" onClick={onLogout}>Log out</Button></li>
                </>
              ) : (
                <>
                  <li><NavLink to="/login" onClick={close}>Login</NavLink></li>
                  <li><Button to="/book" size="sm" onClick={close}>{settings.navBookButtonText || 'Book Consultation'}</Button></li>
                </>
              )}
            </ul>
          </nav>
        </div>
      </header>

      {showMobileBook && (
        <Link to="/book" className="btn btn-primary mobile-book-cta">
          {settings.navBookButtonText || 'Book Consultation'}
        </Link>
      )}

      {/* Track Status Modal */}
      <TrackStatusModal open={trackOpen} onClose={() => setTrackOpen(false)} />
    </>
  );
}