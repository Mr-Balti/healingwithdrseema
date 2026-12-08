import { Outlet } from 'react-router-dom';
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
} from 'lucide-react';
import Navbar from './Navbar.jsx';
import Sidebar from './Sidebar.jsx';
import useAuth from '../../hooks/useAuth.js';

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

export default function DashboardLayout() {
  const { user } = useAuth();
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <Navbar />
      <div className="dash">
        <Sidebar links={LINKS[user.role]} />
        <main id="main" className="dash-main"><Outlet /></main>
      </div>
    </>
  );
}
