import { Outlet, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  CalendarClock,
  UserRound,
  Clock,
  Stethoscope,
  CreditCard,
  Users,
  ScrollText,
  SlidersHorizontal,
  Eye,
  LogOut,
} from 'lucide-react';
import Sidebar from './Sidebar.jsx';
import useAuth from '../../hooks/useAuth.js';
import { useSettings } from '../../context/SettingsContext.jsx';

const LINKS = {
  patient: [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/dashboard/appointments', label: 'Appointments', icon: CalendarDays },
    { to: '/dashboard/profile', label: 'Profile', icon: UserRound },
  ],
  therapist: [
    { to: '/therapist', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/therapist/appointments', label: 'Appointments', icon: CalendarDays },
    { to: '/therapist/availability', label: 'Availability', icon: Clock },
    { to: '/therapist/profile', label: 'Profile', icon: Stethoscope },
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/schedule', label: 'Schedule & Slots', icon: CalendarClock },
    { to: '/admin/appointments', label: 'Appointments', icon: CalendarDays },
    { to: '/admin/payments', label: 'Payments & Refunds', icon: CreditCard },
    { to: '/admin/therapists', label: 'Consultants', icon: Stethoscope },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/settings', label: 'Clinic Settings', icon: SlidersHorizontal },
    { to: '/admin/audit', label: 'Audit & Support', icon: ScrollText },
  ],
};

const PANEL_TITLES = { admin: 'Admin Panel', patient: 'Patient Dashboard', therapist: 'Consultant Dashboard' };

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const onLogout = async () => { await logout(); navigate('/'); };
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      {/* Dashboard top bar only — the public website menu does not belong here.
          "View Site" is the one door back to the public website. */}
      <header className="dash-topbar">
        <div className="dash-topbar-brand">
          <img src={settings.logoUrl || '/images/logo.webp'} alt="" width="42" height="42" />
          <div>
            <strong>{PANEL_TITLES[user.role] || 'Dashboard'}</strong>
            <span>{user.name} · {user.role}</span>
          </div>
        </div>
        <div className="dash-topbar-actions">
          <Link to="/" className="btn btn-secondary btn-sm"><Eye size={16} /> View Site</Link>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onLogout}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </header>
      <div className="dash">
        <Sidebar links={LINKS[user.role]} />
        <main id="main" className="dash-main"><Outlet /></main>
      </div>
    </>
  );
}
