import { adminService } from '../services/adminService.js';
import useAsync from '../hooks/useAsync.js';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Button from '../components/common/Button.jsx';
import { formatCurrency } from '../utils/formatCurrency.js';
import { CalendarClock, SlidersHorizontal, CalendarDays, CreditCard } from 'lucide-react';

export default function AdminDashboard() {
  const { data: s, loading, error } = useAsync(() => adminService.stats(), []);
  if (loading) return <Loader />;
  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  const n = (o, k) => o?.[k] || 0;
  return (
    <>
      <h1>Platform Overview</h1>
      <p style={{ color: 'var(--muted)', marginBottom: '1.5rem' }}>
        Manage appointment dates &amp; times, pricing, session durations, emails, and bookings directly from here.
      </p>

      <div className="btn-row" style={{ marginBottom: '2rem' }}>
        <Button to="/admin/schedule" size="sm"><CalendarClock size={16} /> Manage Schedule &amp; Slots</Button>
        <Button to="/admin/settings" size="sm" variant="secondary"><SlidersHorizontal size={16} /> Pricing, Duration &amp; Settings</Button>
        <Button to="/admin/appointments" size="sm" variant="secondary"><CalendarDays size={16} /> Appointments</Button>
        <Button to="/admin/payments" size="sm" variant="secondary"><CreditCard size={16} /> Payments &amp; Refunds</Button>
      </div>

      <div className="stat-grid">
        <div className="stat"><strong>{n(s.users, 'patient')}</strong><span>Patients</span></div>
        <div className="stat"><strong>{n(s.users, 'therapist')}</strong><span>Consultant accounts</span></div>
        <div className="stat"><strong>{s.openSlots ?? 0}</strong><span>Open future slots</span></div>
        <div className="stat"><strong>{n(s.appointments, 'pending_review')}</strong><span>Slips awaiting review</span></div>
        <div className="stat"><strong>{n(s.appointments, 'confirmed')}</strong><span>Confirmed appointments</span></div>
        <div className="stat"><strong>{n(s.appointments, 'pending_payment')}</strong><span>Waiting for payment</span></div>
        <div className="stat"><strong>{s.refundsPending}</strong><span>Refund requests open</span></div>
      </div>

      <h2>Payments received</h2>
      {s.revenue.length ? (
        <div className="stat-grid">
          {s.revenue.map((r) => (
            <div className="stat" key={`${r.isMock}${r.currency}`}>
              <strong>{formatCurrency(r.total, r.currency)}</strong>
              <span>{r.count} payments {r.isMock ? '(TEST, not real money)' : '(verified)'}</span>
            </div>
          ))}
        </div>
      ) : <p>No successful payments yet.</p>}
    </>
  );
}
