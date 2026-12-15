import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { appointmentService } from '../services/appointmentService.js';
import { therapistService } from '../services/therapistService.js';
import useAsync from '../hooks/useAsync.js';
import { useToast, useConfirm } from '../context/UIContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';
import { formatDateTime } from '../utils/formatDate.js';
import { formatCurrency } from '../utils/formatCurrency.js';
import { statusLabel, statusTone } from '../utils/roles.js';

export default function PatientAppointments() {
  const { data, loading, error, reload } = useAsync(() => appointmentService.mine(), []);
  const toast = useToast();
  const confirm = useConfirm();
  const { settings } = useSettings();
  const [tab, setTab] = useState('upcoming');
  const [msg, setMsg] = useState({ error: '', ok: '' });
  const [details, setDetails] = useState({});
  const [resched, setResched] = useState(null); // { appt, slots, slotId, busy }

  const openReschedule = async (a) => {
    setResched({ appt: a, slots: null, slotId: '', busy: false });
    try {
      const tid = a.therapist?._id || a.therapistId?._id || a.therapistId;
      const r = await therapistService.availability(tid);
      setResched({ appt: a, slots: (r.slots || []).filter((x) => x._id !== a.availabilityReference), slotId: '', busy: false });
    } catch (err) { toast.error(err.message); setResched(null); }
  };

  const submitReschedule = async (e) => {
    e.preventDefault();
    if (!resched.slotId) return;
    setResched({ ...resched, busy: true });
    try {
      await appointmentService.reschedule(resched.appt._id, resched.slotId);
      toast.success('Appointment rescheduled. Confirmation sent to your email.');
      setResched(null); reload();
    } catch (err) { toast.error(err.message); setResched({ ...resched, busy: false }); }
  };

  const backendBase = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

  if (loading) return <Loader />;
  if (error) return <ErrorMessage>{error}</ErrorMessage>;

  const now = new Date();
  const filters = {
    upcoming: (a) => ['confirmed', 'pending_review'].includes(a.bookingStatus) && new Date(a.startTime) > now,
    pending: (a) => a.bookingStatus === 'pending_payment',
    history: (a) => a.bookingStatus === 'completed',
    refunds: (a) => ['cancelled_by_patient', 'cancelled_by_therapist'].includes(a.bookingStatus),
  };
  const list = data.items.filter(filters[tab]);

  const cancel = async (a) => {
    const paid = a.bookingStatus === 'confirmed';
    const d24 = settings.cancel24hDeductionPercent ?? 10;
    const d12 = settings.cancel12to24hDeductionPercent ?? 30;
    const dUnder = settings.cancelUnder12hDeductionPercent ?? 50;

    const ok = await confirm({
      title: paid ? 'Cancel Confirmed Appointment?' : 'Cancel Pending Booking?',
      message: paid
        ? 'Cancellation Policy deductions apply to confirmed bookings:'
        : 'Are you sure you want to cancel this pending booking and release the time slot?',
      details: paid
        ? [
            `24+ hours before session: ${d24}% administrative fee (${100 - d24}% refund)`,
            `12 to 24 hours before session: ${d12}% deduction (${100 - d12}% refund)`,
            `Less than 12 hours: ${dUnder}% deduction (${100 - dUnder}% refund)`,
          ]
        : [],
      confirmText: 'Yes, Cancel Appointment',
      cancelText: 'Keep Appointment',
      tone: 'danger',
    });

    if (!ok) return;

    try {
      const r = await appointmentService.cancel(a._id);
      const text = r.message || 'Booking cancelled.';
      setMsg({ error: '', ok: text });
      toast.success(text);
      reload();
    } catch (err) {
      setMsg({ error: err.message, ok: '' });
      toast.error(err.message);
    }
  };

  const toggleDetails = async (a) => {
    if (details[a._id]) {
      setDetails({ ...details, [a._id]: null });
      return;
    }
    try { 
      const r = await appointmentService.get(a._id); 
      setDetails({ ...details, [a._id]: r.appointment }); 
    } catch (err) { 
      setMsg({ error: err.message, ok: '' }); 
    }
  };

  return (
    <>
      <h1>My appointments</h1>
      <div className="tabs" role="tablist" aria-label="Appointment lists">
        {[['upcoming', 'Upcoming'], ['pending', 'Pending payment'], ['history', 'History'], ['refunds', 'Refunds']].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className="chip" aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      <ErrorMessage>{msg.error}</ErrorMessage>
      <ErrorMessage tone="ok">{msg.ok}</ErrorMessage>
      
      {!list.length ? <EmptyState icon={CalendarDays} title="Nothing here yet" text="Appointments in this list will appear here." /> : (
        <div className="list">{list.map((a) => {
          const d = details[a._id];
          const refundStatus = a.payment?.refundStatus || a.refundStatus || 'requested';
          const refundAmount = a.payment?.refundAmount ?? a.refundAmount;
          const deductionPercent = a.payment?.deductionPercent ?? a.deductionPercent ?? 0;
          const rawSlip = a.payment?.refundReceiptUrl || a.refundReceiptUrl || a.payment?.refundSlip || a.payment?.refundReceipt;
          const fullSlipUrl = rawSlip ? (rawSlip.startsWith('http') ? rawSlip : `${backendBase}${rawSlip}`) : null;

          return (
            <div className="item" key={a._id} style={{ alignItems: 'flex-start' }}>
              <div>
                <h3>{a.therapist?.professionalName}</h3>
                <p>{formatDateTime(a.startTime)} - {a.sessionType === 'online' ? 'Online' : 'In clinic'} - {formatCurrency(a.amount, a.currency)}</p>
                <span className={`badge ${statusTone(a.bookingStatus)}`}>{statusLabel(a.bookingStatus)}</span>
                
                {tab === 'refunds' && (
                  <div style={{ marginTop: '0.75rem', background: '#F8FAFC', padding: '1rem', borderRadius: '8px', border: '1px solid var(--line)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <strong style={{ fontSize: '0.92rem', color: '#1E293B' }}>
                        💳 Refund Calculation & Status
                      </strong>
                      <span 
                        className={`badge ${refundStatus === 'refunded' ? 'badge-ok' : refundStatus === 'rejected' ? 'badge-danger' : 'badge-warn'}`} 
                        style={{ textTransform: 'capitalize' }}
                      >
                        Status: {refundStatus}
                      </span>
                    </div>

                    {refundAmount !== undefined && refundAmount !== null ? (
                      <div style={{ fontSize: '0.88rem', color: '#334155', marginBottom: '0.6rem', lineHeight: 1.6 }}>
                        <div>
                          • <strong>Refund Payable:</strong>{' '}
                          <span style={{ color: '#059669', fontWeight: 700 }}>
                            {formatCurrency(refundAmount, a.currency)}
                          </span>{' '}
                          ({100 - deductionPercent}% of {formatCurrency(a.amount, a.currency)})
                        </div>
                        <div style={{ color: '#64748B', fontSize: '0.84rem' }}>
                          • <strong>Deduction Applied:</strong> {deductionPercent}% administrative fee as per cancellation policy.
                        </div>
                      </div>
                    ) : (
                      <p style={{ margin: '0 0 0.6rem', fontSize: '0.85rem', color: '#475569' }}>
                        No paid amount was recorded for this cancelled booking.
                      </p>
                    )}

                    {/* Admin ki upload ki hui refund slip ka button */}
                    {fullSlipUrl ? (
                      <div style={{ marginTop: '0.65rem', paddingTop: '0.5rem', borderTop: '1px dashed #CBD5E1' }}>
                        <a
                          href={fullSlipUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="btn btn-primary btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', textDecoration: 'none' }}
                        >
                          🧾 View Refund Payment Slip
                        </a>
                      </div>
                    ) : (
                      refundAmount > 0 && (
                        <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748B', fontStyle: 'italic' }}>
                          Admin will upload your refund transfer slip here once processed.
                        </p>
                      )
                    )}
                  </div>
                )}

                {/* Session Details Toggle View */}
                {d && (
                  <div style={{ marginTop: '0.75rem', padding: '1rem', background: '#F0F9FF', borderRadius: '8px', border: '1px solid #BAE6FD' }}>
                    {d.sessionType === 'online' ? (
                      <div>
                        {d.sessionDetails?.meetingLink ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <p style={{ margin: 0, fontSize: '0.92rem', color: '#1E293B' }}>
                              Please join using the link below on <strong>{formatDateTime(d.startTime)}</strong>.
                            </p>
                            <div>
                              <a 
                                href={d.sessionDetails.meetingLink.startsWith('http') ? d.sessionDetails.meetingLink : `https://${d.sessionDetails.meetingLink}`} 
                                target="_blank" 
                                rel="noreferrer noopener" 
                                className="btn btn-primary btn-sm"
                                style={{ background: '#0284C7', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                              >
                                🔗 Join Video Consultation Room
                              </a>
                            </div>
                          </div>
                        ) : (
                          <p style={{ margin: 0, color: '#64748B', fontSize: '0.9rem' }}>
                            Online meeting link will be updated here by the clinic prior to your session.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div>
                        <p style={{ margin: '0 0 0.4rem', fontSize: '0.9rem', color: '#1E293B', fontWeight: 600 }}>
                          🏥 In-Clinic Visit Address:
                        </p>
                        <p style={{ margin: '0 0 0.5rem', fontSize: '0.88rem', color: '#334155' }}>
                          {d.sessionDetails?.clinicAddress || d.therapist?.clinicAddress || 'Dr. Seema Psychological Consultancy Clinic, Suite 402, Executive Healthcare Plaza, F-8 Markaz, Islamabad'}
                        </p>
                        <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748B', fontStyle: 'italic' }}>
                          {d.sessionDetails?.instructions || 'Please arrive 10 minutes before your slot.'}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="btn-row">
                {a.bookingStatus === 'pending_payment' && <Button to={`/checkout/${a._id}`} size="sm">Pay & Secure Slot</Button>}
                
                {a.bookingStatus === 'confirmed' && (
                  <Button size="sm" variant="secondary" onClick={() => toggleDetails(a)}>
                    {details[a._id] ? 'Minimize Details' : 'Session Details'}
                  </Button>
                )}

                {['confirmed', 'completed'].includes(a.bookingStatus) && (
                  <Link className="btn btn-primary btn-sm" to={`/payment-result/${a._id}`} style={{ padding: '0.4rem 0.8rem' }}>
                    🧾 View / Print Bill
                  </Link>
                )}

                {['pending_payment', 'pending_review', 'confirmed'].includes(a.bookingStatus) && new Date(a.startTime) > now && (
                  <Button size="sm" variant="secondary" onClick={() => openReschedule(a)}>
                    Reschedule
                  </Button>
                )}

                {['pending_payment', 'confirmed'].includes(a.bookingStatus) && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => cancel(a)}
                    style={{ borderColor: '#EF4444', color: '#DC2626', background: '#FEF2F2' }}
                  >
                    Cancel Appointment
                  </Button>
                )}
              </div>
            </div>
          );
        })}</div>
      )}
      {resched && (
        <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setResched(null); }}>
          <form className="form-card modal-card" onSubmit={submitReschedule}>
            <h3>Reschedule Appointment</h3>
            <p style={{ color: 'var(--muted)' }}>Current: {formatDateTime(resched.appt.startTime)} PKT. Choose a new open slot — no extra charge.</p>
            <p style={{ background: '#f0f9f9', padding: '.7rem .9rem', borderRadius: 8 }}>
              Your preferred time is not in the clinic schedule?{' '}
              <a target="_blank" rel="noopener noreferrer"
                href={`https://wa.me/${settings.adminWhatsapp || '923408013664'}?text=${encodeURIComponent(`Assalam-o-Alaikum, I want to reschedule appointment ${resched.appt.ticketNumber || ''} to a time outside the online schedule. My preferred day/time is: `)}`}>
                Request it on WhatsApp
              </a>{' '}
              or use the <a href="/contact">contact form</a> — the clinic can open a special slot for you.
            </p>
            {resched.slots === null ? <Loader label="Loading open slots…" />
              : !resched.slots.length ? <p>No other open slots right now. Please contact the clinic on WhatsApp.</p>
              : (
                <div style={{ display: 'grid', gap: '.45rem', maxHeight: 320, overflowY: 'auto', marginBottom: '1rem' }}>
                  {resched.slots.map((slot) => (
                    <label key={slot._id} style={{ display: 'flex', gap: '.6rem', alignItems: 'center', padding: '.55rem .75rem', border: '1px solid var(--line)', borderRadius: 8, cursor: 'pointer' }}>
                      <input type="radio" name="slot" value={slot._id} checked={resched.slotId === slot._id}
                        onChange={() => setResched({ ...resched, slotId: slot._id })} />
                      {formatDateTime(slot.startTime)} PKT
                    </label>
                  ))}
                </div>
              )}
            <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
              <Button type="button" variant="secondary" size="sm" onClick={() => setResched(null)}>Cancel</Button>
              <Button type="submit" size="sm" loading={resched.busy} disabled={!resched.slotId}>Confirm New Time</Button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}