import { adminService } from '../services/adminService.js';
import useAsync from '../hooks/useAsync.js';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Button from '../components/common/Button.jsx';
import { formatCurrency } from '../utils/formatCurrency.js';
import { useState } from 'react';
import { CalendarClock, SlidersHorizontal, CalendarDays, CreditCard, TriangleAlert, Megaphone } from 'lucide-react';
import Input from '../components/common/Input.jsx';
import { useToast } from '../context/UIContext.jsx';

export default function AdminDashboard() {
  const toast = useToast();
  const [bc, setBc] = useState({ audience: 'patient', subject: '', message: '', sendEmail: false });
  const [bcBusy, setBcBusy] = useState(false);
  const { data: s, loading, error } = useAsync(() => adminService.stats(), []);
  const sendBroadcast = async (e) => {
    e.preventDefault(); setBcBusy(true);
    try {
      const r = await adminService.broadcast(bc);
      toast.success(`Announcement sent to ${r.recipients} user(s)${r.emailed ? `, ${r.emailed} email(s)` : ''}.`);
      setBc({ audience: 'patient', subject: '', message: '', sendEmail: false });
    } catch (err) { toast.error(err.message); } finally { setBcBusy(false); }
  };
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

      {s.warnings?.length > 0 && (
        <div className="alert alert-warn" role="alert" style={{ alignItems: 'flex-start', marginBottom: '1.5rem' }}>
          <TriangleAlert size={20} />
          <div>
            <strong>Setup warnings — patients may not be able to book:</strong>
            <ul style={{ margin: '.35rem 0 0', paddingLeft: '1.1rem' }}>
              {s.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          </div>
        </div>
      )}

      <div className="stat-grid">
        <div className="stat"><strong>{n(s.users, 'patient')}</strong><span>Patients</span></div>
        <div className="stat"><strong>{n(s.users, 'therapist')}</strong><span>Consultant accounts</span></div>
        <div className="stat"><strong>{s.openSlots ?? 0}</strong><span>Open future slots</span></div>
        <div className="stat"><strong>{n(s.appointments, 'pending_review')}</strong><span>Slips awaiting review</span></div>
        <div className="stat"><strong>{n(s.appointments, 'confirmed')}</strong><span>Confirmed appointments</span></div>
        <div className="stat"><strong>{n(s.appointments, 'pending_payment')}</strong><span>Waiting for payment</span></div>
        <div className="stat"><strong>{s.refundsPending}</strong><span>Refund requests open</span></div>
        <div className="stat"><strong>{s.todayCount ?? 0}</strong><span>Appointments today</span></div>
        <div className="stat"><strong>{s.supportOpen ?? 0}</strong><span>Open support messages</span></div>
      </div>

      <h2>Revenue Report</h2>
      {s.revenueReport ? (
        <>
          <div className="stat-grid">
            <div className="stat"><strong>{formatCurrency(s.revenueReport.today.total)}</strong><span>Today ({s.revenueReport.today.count} payments)</span></div>
            <div className="stat"><strong>{formatCurrency(s.revenueReport.last7Days.total)}</strong><span>Last 7 days ({s.revenueReport.last7Days.count})</span></div>
            <div className="stat"><strong>{formatCurrency(s.revenueReport.last30Days.total)}</strong><span>Last 30 days ({s.revenueReport.last30Days.count})</span></div>
            <div className="stat"><strong>{formatCurrency(s.revenueReport.allTime.total)}</strong><span>All-time received ({s.revenueReport.allTime.count})</span></div>
            <div className="stat"><strong>{formatCurrency(s.revenueReport.refundsTotal)}</strong><span>Refunded ({s.revenueReport.refundsCount})</span></div>
            <div className="stat"><strong>{formatCurrency(s.revenueReport.netAllTime)}</strong><span>Net revenue (after refunds)</span></div>
            <div className="stat"><strong>{formatCurrency(s.revenueReport.pendingReview.total)}</strong><span>Slips awaiting review ({s.revenueReport.pendingReview.count})</span></div>
          </div>

          <h3>Last 14 days</h3>
          <div className="revenue-chart" role="img" aria-label="Daily revenue, last 14 days">
            {s.revenueReport.daily.map((d) => {
              const max = Math.max(1, ...s.revenueReport.daily.map((x) => x.total));
              return (
                <div className="revenue-bar-wrap" key={d.date} title={`${d.date}: ${formatCurrency(d.total)} (${d.count} payments)`}>
                  <div className="revenue-bar" style={{ height: `${Math.max(3, (d.total / max) * 100)}%` }} />
                  <span>{d.date.slice(8)}</span>
                </div>
              );
            })}
          </div>

          {s.revenueReport.byMethod.length > 0 && (
            <>
              <h3>By payment method</h3>
              <div className="stat-grid">
                {s.revenueReport.byMethod.map((m) => (
                  <div className="stat" key={m.method}>
                    <strong>{formatCurrency(m.total)}</strong>
                    <span style={{ textTransform: 'capitalize' }}>{m.method} · {m.count} payments</span>
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="btn-row">
            <Button size="sm" variant="secondary" onClick={() => adminService.exportCsv('payments')}>Export Payments CSV</Button>
            <Button size="sm" variant="secondary" to="/admin/payments">Open Payments &amp; Refunds</Button>
          </div>
        </>
      ) : <p>No successful payments yet.</p>}

      <h2 style={{ marginTop: '2.5rem' }}><Megaphone size={20} /> Send Announcement</h2>
      <form className="form-card" onSubmit={sendBroadcast} style={{ maxWidth: 640 }}>
        <Input label="Audience" as="select" value={bc.audience} onChange={(e) => setBc({ ...bc, audience: e.target.value })}>
          <option value="patient">All patients</option>
          <option value="therapist">All consultants</option>
          <option value="all">Patients + consultants</option>
        </Input>
        <Input label="Subject" value={bc.subject} onChange={(e) => setBc({ ...bc, subject: e.target.value })} required />
        <Input label="Message" as="textarea" value={bc.message} onChange={(e) => setBc({ ...bc, message: e.target.value })} required />
        <label style={{ display: 'flex', gap: '.5rem', alignItems: 'center', fontWeight: 600, marginBottom: '1rem' }}>
          <input type="checkbox" checked={bc.sendEmail} onChange={(e) => setBc({ ...bc, sendEmail: e.target.checked })} />
          Also send by email
        </label>
        <Button type="submit" size="sm" loading={bcBusy}>Send Announcement</Button>
      </form>
    </>
  );
}
