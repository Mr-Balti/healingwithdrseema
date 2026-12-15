import { useState } from 'react';
import { adminService } from '../services/adminService.js';
import useAsync from '../hooks/useAsync.js';
import { useToast, useConfirm } from '../context/UIContext.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import { formatDateTime, formatDay, formatTime } from '../utils/formatDate.js';
import { formatCurrency } from '../utils/formatCurrency.js';
import { statusLabel } from '../utils/roles.js';
import { Plus, CalendarClock, X, CheckCircle2 } from 'lucide-react';
import BillModal from '../components/BillModal.jsx';

const statusTone = (status) => {
  switch (status) {
    case 'confirmed': return 'badge-ok';
    case 'pending_review':
    case 'pending_payment': return 'badge-warn';
    case 'completed': return 'badge';
    case 'cancelled_by_patient':
    case 'cancelled_by_therapist':
    case 'no_show': return 'badge-danger';
    default: return 'badge';
  }
};

export default function AdminAppointments() {
  const toast = useToast();
  const confirm = useConfirm();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [actionLoading, setActionLoading] = useState(null);
  const [meetingLinks, setMeetingLinks] = useState({});

  // Modals: Reschedule & Manual Create
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [openSlots, setOpenSlots] = useState([]);
  const [newSlotId, setNewSlotId] = useState('');
  const [manualModal, setManualModal] = useState(false);
  const [billTarget, setBillTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);

  const deleteAppt = async (a) => {
    const ok = await confirm({ title: 'Delete Appointment?', message: `Permanently delete appointment ${a.ticketNumber || ''}? Payments for it will also be deleted.`, confirmText: 'Delete', tone: 'danger' });
    if (!ok) return;
    try { await adminService.deleteAppointment(a._id); toast.success('Appointment deleted.'); reload(); }
    catch (err) { toast.error(err.message); }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    try {
      await adminService.editAppointmentDetails(editTarget._id, {
        patientName: editTarget.patientName, patientEmail: editTarget.patientEmail,
        patientPhone: editTarget.patientPhone, amount: Number(editTarget.amount),
        notes: editTarget.notes, sessionType: editTarget.sessionType,
      });
      toast.success('Appointment details updated.');
      setEditTarget(null); reload();
    } catch (err) { toast.error(err.message); }
  };
  const [manualForm, setManualForm] = useState({
    availabilityId: '',
    sessionType: 'online',
    patientName: '',
    patientEmail: '',
    patientPhone: '',
    meetingLink: '',
    notes: '',
    customAmount: '',
    confirmImmediately: true,
  });

  const { data, loading, error, reload } = useAsync(
    () => adminService.appointments({ status, q, page }),
    [status, q, page]
  );
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const backendBase = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

  const handleAcceptWithLink = async (a) => {
    try {
      setActionLoading(a._id);
      const customLink = meetingLinks[a._id] !== undefined ? meetingLinks[a._id] : (a.sessionDetails?.meetingLink || '');
      const payload = {
        bookingStatus: 'confirmed',
        ...(a.sessionType === 'online' && customLink ? { sessionDetails: { meetingLink: customLink.trim() } } : {}),
      };
      const res = await adminService.updateAppointmentDetails(a._id, payload);
      if (res?.emailStatus?.sent) {
        toast.success(`Appointment confirmed & confirmation email sent to ${res.emailStatus.to || 'patient'}!`);
      } else if (res?.emailStatus?.error) {
        toast.warn(`Appointment confirmed, but email was not sent: ${res.emailStatus.error}`);
      } else {
        toast.success('Appointment confirmed successfully!');
      }
      reload();
    } catch (err) {
      toast.error(err.message || 'Failed to update appointment.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (a) => {
    const ok = await confirm({
      title: 'Reject / Cancel Appointment?',
      message: `Are you sure you want to cancel the appointment for ${a.patientId?.name || a.guestInfo?.name || 'this patient'}?`,
      confirmText: 'Yes, Reject / Cancel',
      tone: 'danger',
    });
    if (!ok) return;

    try {
      setActionLoading(a._id);
      await adminService.updateAppointmentStatus(a._id, 'cancelled_by_therapist');
      toast.success('Appointment cancelled and slot released.');
      reload();
    } catch (err) {
      toast.error(err.message || 'Failed to reject appointment.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleMarkStatus = async (a, nextStatus, label) => {
    const ok = await confirm({
      title: `Mark as ${label}?`,
      message: `Update appointment for ${a.patientId?.name || a.guestInfo?.name || 'this patient'} to "${label}"?`,
      confirmText: `Mark ${label}`,
      tone: nextStatus === 'no_show' ? 'warn' : 'primary',
    });
    if (!ok) return;
    try {
      setActionLoading(a._id);
      await adminService.updateAppointmentStatus(a._id, nextStatus);
      toast.success(`Appointment marked as ${label}.`);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleSaveLink = async (a) => {
    const link = (meetingLinks[a._id] ?? a.sessionDetails?.meetingLink ?? '').trim();
    if (!link || !/^https?:\/\/[^\s]+$/i.test(link)) {
      toast.error('Please enter a valid http(s) meeting link.');
      return;
    }
    try {
      setActionLoading(a._id);
      const res = await adminService.updateAppointmentDetails(a._id, {
        sessionDetails: { meetingLink: link },
      });
      if (res?.emailStatus?.sent) {
        toast.success('Meeting link updated & emailed to the patient!');
      } else {
        toast.success('Meeting link updated successfully!');
      }
      reload();
    } catch (err) {
      toast.error(err.message || 'Failed to save link.');
    } finally {
      setActionLoading(null);
    }
  };

  const openReschedule = async (a) => {
    setRescheduleTarget(a);
    setNewSlotId('');
    try {
      const res = await adminService.availability({ therapistId: a.therapistId?._id, status: 'available' });
      const future = (res.slots || []).filter((s) => new Date(s.startTime) > new Date());
      setOpenSlots(future);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const submitReschedule = async (e) => {
    e.preventDefault();
    if (!newSlotId) return toast.error('Please select a new time slot.');
    try {
      setActionLoading(rescheduleTarget._id);
      await adminService.rescheduleAppointment(rescheduleTarget._id, newSlotId);
      toast.success('Appointment rescheduled and patient notified by email!');
      setRescheduleTarget(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const openManualCreate = async () => {
    setManualModal(true);
    setManualForm({
      availabilityId: '',
      sessionType: 'online',
      patientName: '',
      patientEmail: '',
      patientPhone: '',
      meetingLink: '',
      notes: '',
      customAmount: '',
      confirmImmediately: true,
    });
    try {
      const res = await adminService.availability({ status: 'available' });
      const future = (res.slots || []).filter((s) => new Date(s.startTime) > new Date());
      setOpenSlots(future);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const submitManualCreate = async (e) => {
    e.preventDefault();
    if (!manualForm.availabilityId) return toast.error('Please pick an open time slot.');
    try {
      setActionLoading('manual');
      const payload = {
        availabilityId: manualForm.availabilityId,
        sessionType: manualForm.sessionType,
        patientName: manualForm.patientName.trim(),
        patientEmail: manualForm.patientEmail.trim(),
        patientPhone: manualForm.patientPhone.trim(),
        notes: manualForm.notes.trim(),
        meetingLink: manualForm.meetingLink.trim(),
        confirmImmediately: manualForm.confirmImmediately,
        ...(manualForm.customAmount !== '' ? { customAmount: Number(manualForm.customAmount) } : {}),
      };
      const res = await adminService.createAppointment(payload);
      toast.success(
        res?.emailStatus?.sent
          ? 'Manual booking created, confirmed, and emailed to patient!'
          : 'Manual booking created!'
      );
      setManualModal(false);
      reload();
    } catch (err) {
      toast.error(err.message || 'Could not create booking.');
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
        <h1 style={{ margin: 0 }}>Appointments</h1>
        <Button size="sm" onClick={openManualCreate}>
          <Plus size={16} /> Create Manual Booking
        </Button>
      </div>

      <div className="grid-2" style={{ maxWidth: 620, marginBottom: '1rem' }}>
        <Input
          label="Search Patient or Ticket ID"
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }}
          placeholder="Name, email, phone, or SEM-..."
        />
        <Input label="Status" as="select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All</option>
          {['pending_payment', 'pending_review', 'confirmed', 'completed', 'no_show', 'cancelled_by_patient', 'cancelled_by_therapist', 'expired'].map((s) => (
            <option key={s} value={s}>{statusLabel(s)}</option>
          ))}
        </Input>
      </div>

      {loading ? <Loader /> : error ? <ErrorMessage>{error}</ErrorMessage> : !data?.items?.length ? <EmptyState title="No appointments found" text="No appointment matches your search or filters. Try clearing them to see everything." /> : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Patient</th>
                  <th>Consultant</th>
                  <th>Mode &amp; Fee</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Actions &amp; Meeting Link</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((a) => {
                  const isOnline = a.sessionType === 'online';
                  const currentLink = meetingLinks[a._id] !== undefined ? meetingLinks[a._id] : (a.sessionDetails?.meetingLink || '');

                  return (
                    <tr key={a._id}>
                      <td>
                        {formatDateTime(a.startTime)}
                        {a.ticketNumber && <><br /><small style={{ fontFamily: 'monospace', color: 'var(--teal-strong)' }}>{a.ticketNumber}</small></>}
                      </td>
                      <td>
                        <strong>{a.patientId?.name || a.guestInfo?.name || 'Guest Patient'}</strong>
                        <br />
                        <small>{a.patientId?.email || a.guestInfo?.email || ''}</small>
                        {(a.patientId?.phone || a.guestInfo?.phone) && <><br /><small>{a.patientId?.phone || a.guestInfo?.phone}</small></>}
                      </td>
                      <td>{a.therapistId?.professionalName}</td>
                      <td>
                        <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>{a.sessionType}</span>
                        <br />
                        <small>{formatCurrency(a.amount, a.currency)}</small>
                      </td>
                      <td>
                        <span className={`badge ${statusTone(a.bookingStatus)}`}>
                          {statusLabel(a.bookingStatus)}
                        </span>
                      </td>
                      <td>
                        <span style={{
                          fontWeight: 700,
                          padding: '0.2rem 0.5rem',
                          borderRadius: '4px',
                          fontSize: '0.8rem',
                          textTransform: 'uppercase',
                          background: a.paymentStatus === 'paid' ? '#DEF7EC' : a.paymentStatus === 'failed' ? '#FDE8E8' : '#FEF08A',
                          color: a.paymentStatus === 'paid' ? '#03543F' : a.paymentStatus === 'failed' ? '#9B1C1C' : '#723B13',
                        }}>
                          {a.paymentStatus === 'paid' ? 'PAID' : a.paymentStatus === 'failed' ? 'FAILED / REJECTED' : 'PENDING'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {a.paymentReceiptUrl && (
                            <div>
                              <a
                                href={a.paymentReceiptUrl.startsWith('http') ? a.paymentReceiptUrl : `${backendBase}${a.paymentReceiptUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  background: '#E0F2FE',
                                  color: '#0369A1',
                                  fontWeight: 600,
                                  padding: '4px 8px',
                                  borderRadius: '4px',
                                  textDecoration: 'none',
                                  fontSize: '0.8rem',
                                  display: 'inline-block',
                                }}
                              >
                                View Payment Slip
                              </a>
                            </div>
                          )}

                          {isOnline && (
                            <div style={{ background: '#F8FAFC', padding: '6px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                              <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '2px' }}>
                                Online Meeting URL:
                              </label>
                              <div style={{ display: 'flex', gap: '4px' }}>
                                <input
                                  type="url"
                                  placeholder="Paste Google Meet link..."
                                  value={currentLink}
                                  onChange={(e) => setMeetingLinks({ ...meetingLinks, [a._id]: e.target.value })}
                                  style={{ width: '100%', padding: '4px 6px', fontSize: '0.8rem', borderRadius: '4px', border: '1px solid #CBD5E1' }}
                                />
                                {a.bookingStatus === 'confirmed' && (
                                  <button
                                    type="button"
                                    disabled={actionLoading === a._id}
                                    onClick={() => handleSaveLink(a)}
                                    style={{ background: '#0284C7', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}
                                  >
                                    Save &amp; Email
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                            {(a.bookingStatus === 'pending_review' || a.bookingStatus === 'pending_payment') && (
                              <>
                                <button
                                  type="button"
                                  disabled={actionLoading === a._id}
                                  onClick={() => handleAcceptWithLink(a)}
                                  style={{ background: '#28a745', color: '#fff', border: 'none', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600 }}
                                >
                                  {actionLoading === a._id ? 'Processing...' : 'Accept & Confirm'}
                                </button>
                                <button
                                  type="button"
                                  disabled={actionLoading === a._id}
                                  onClick={() => handleReject(a)}
                                  style={{ background: '#dc3545', color: '#fff', border: 'none', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600 }}
                                >
                                  Reject
                                </button>
                              </>
                            )}

                            {a.bookingStatus === 'confirmed' && (
                              <>
                                <button
                                  type="button"
                                  disabled={actionLoading === a._id}
                                  onClick={() => handleMarkStatus(a, 'completed', 'Completed')}
                                  style={{ background: '#16232E', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600 }}
                                >
                                  Complete
                                </button>
                                <button
                                  type="button"
                                  disabled={actionLoading === a._id}
                                  onClick={() => handleMarkStatus(a, 'no_show', 'No Show')}
                                  style={{ background: '#B45309', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600 }}
                                >
                                  No Show
                                </button>
                                <button
                                  type="button"
                                  disabled={actionLoading === a._id}
                                  onClick={() => openReschedule(a)}
                                  style={{ background: '#475569', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600 }}
                                >
                                  Reschedule
                                </button>
                                <button
                                  type="button"
                                  disabled={actionLoading === a._id}
                                  onClick={() => handleReject(a)}
                                  style={{ background: '#dc3545', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600 }}
                                >
                                  Cancel
                                </button>
                              </>
                            )}

                            {['pending_payment', 'pending_review'].includes(a.bookingStatus) && (
                              <button
                                type="button"
                                disabled={actionLoading === a._id}
                                onClick={() => openReschedule(a)}
                                style={{ background: '#475569', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600 }}
                              >
                                Reschedule
                              </button>
                            )}
                            <Button size="sm" variant="secondary" onClick={() => setBillTarget(a)}>🧾 Bill</Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditTarget({
                              _id: a._id,
                              patientName: a.patientId?.name || a.guestInfo?.name || '',
                              patientEmail: a.patientId?.email || a.guestInfo?.email || '',
                              patientPhone: a.patientId?.phone || a.guestInfo?.phone || '',
                              amount: a.amount, notes: a.notes || '', sessionType: a.sessionType,
                            })}>Edit</Button>
                            <Button size="sm" variant="ghost" onClick={() => deleteAppt(a)}>Delete</Button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span>Page {page} of {pages}</span>
            <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </>
      )}

      {billTarget && (
        <BillModal appointment={billTarget}
          payment={{ amount: billTarget.amount, currency: billTarget.currency, method: billTarget.paymentMethod,
            paymentStatus: billTarget.paymentStatus === 'paid' ? 'successful' : 'pending',
            refundStatus: billTarget.refundStatus, refundAmount: billTarget.refundAmount }}
          onClose={() => setBillTarget(null)} />
      )}
      {editTarget && (
        <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setEditTarget(null); }}>
          <form className="form-card modal-card" onSubmit={saveEdit}>
            <button type="button" className="modal-close" onClick={() => setEditTarget(null)} aria-label="Close"><X size={20} /></button>
            <h3>Edit Appointment</h3>
            <Input label="Patient Name" value={editTarget.patientName} onChange={(e) => setEditTarget({ ...editTarget, patientName: e.target.value })} required />
            <Input label="Patient Email" type="email" value={editTarget.patientEmail} onChange={(e) => setEditTarget({ ...editTarget, patientEmail: e.target.value })} required />
            <Input label="Patient Phone" value={editTarget.patientPhone} onChange={(e) => setEditTarget({ ...editTarget, patientPhone: e.target.value })} required />
            <Input label="Amount (PKR)" type="number" min="0" value={editTarget.amount} onChange={(e) => setEditTarget({ ...editTarget, amount: e.target.value })} required />
            <Input label="Mode" as="select" value={editTarget.sessionType} onChange={(e) => setEditTarget({ ...editTarget, sessionType: e.target.value })}>
              <option value="online">Online Video Call</option>
              <option value="clinic">In-Clinic Visit</option>
            </Input>
            <Input label="Notes" as="textarea" value={editTarget.notes} onChange={(e) => setEditTarget({ ...editTarget, notes: e.target.value })} />
            <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
              <Button type="button" variant="secondary" size="sm" onClick={() => setEditTarget(null)}>Cancel</Button>
              <Button type="submit" size="sm">Save Changes</Button>
            </div>
          </form>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setRescheduleTarget(null); }}>
          <form className="form-card modal-card" onSubmit={submitReschedule}>
            <button type="button" className="modal-close" onClick={() => setRescheduleTarget(null)} aria-label="Close"><X size={20} /></button>
            <div className="modal-title">
              <div className="modal-icon"><CalendarClock size={20} /></div>
              <h3>Reschedule Appointment</h3>
            </div>
            <p className="modal-help">
              Patient: <strong>{rescheduleTarget.patientId?.name || rescheduleTarget.guestInfo?.name}</strong><br />
              Current: {formatDateTime(rescheduleTarget.startTime)}
            </p>
            <Input label="Choose New Open Slot" as="select" value={newSlotId} onChange={(e) => setNewSlotId(e.target.value)} required>
              <option value="">-- Select an open slot --</option>
              {openSlots.map((s) => (
                <option key={s._id} value={s._id}>
                  {formatDay(s.startTime)} &middot; {formatTime(s.startTime)} – {formatTime(s.endTime)} ({s.sessionType})
                </option>
              ))}
            </Input>
            <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
              <Button type="button" variant="secondary" size="sm" onClick={() => setRescheduleTarget(null)}>Cancel</Button>
              <Button type="submit" size="sm" loading={actionLoading === rescheduleTarget._id}>Confirm Reschedule</Button>
            </div>
          </form>
        </div>
      )}

      {/* Manual Booking Modal */}
      {manualModal && (
        <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setManualModal(false); }}>
          <form className="form-card modal-card" style={{ maxWidth: 540 }} onSubmit={submitManualCreate}>
            <button type="button" className="modal-close" onClick={() => setManualModal(false)} aria-label="Close"><X size={20} /></button>
            <div className="modal-title">
              <div className="modal-icon"><CheckCircle2 size={20} /></div>
              <h3>Create Manual / Walk-In Booking</h3>
            </div>
            <Input label="Select Open Slot" as="select" value={manualForm.availabilityId} onChange={(e) => setManualForm({ ...manualForm, availabilityId: e.target.value })} required>
              <option value="">-- Select date &amp; time --</option>
              {openSlots.map((s) => (
                <option key={s._id} value={s._id}>
                  {formatDay(s.startTime)} &middot; {formatTime(s.startTime)} – {formatTime(s.endTime)} ({s.sessionType})
                </option>
              ))}
            </Input>
            <div className="grid-2">
              <Input label="Consultation Mode" as="select" value={manualForm.sessionType} onChange={(e) => setManualForm({ ...manualForm, sessionType: e.target.value })}>
                <option value="online">Online Video Call</option>
                <option value="clinic">In-Clinic Visit</option>
              </Input>
              <Input label="Fee Override (Optional)" type="number" min={0} value={manualForm.customAmount} onChange={(e) => setManualForm({ ...manualForm, customAmount: e.target.value })} placeholder="Default fee" />
            </div>
            <div className="grid-2">
              <Input label="Patient Name" value={manualForm.patientName} onChange={(e) => setManualForm({ ...manualForm, patientName: e.target.value })} required />
              <Input label="Patient Phone" value={manualForm.patientPhone} onChange={(e) => setManualForm({ ...manualForm, patientPhone: e.target.value })} required />
            </div>
            <Input label="Patient Email" type="email" value={manualForm.patientEmail} onChange={(e) => setManualForm({ ...manualForm, patientEmail: e.target.value })} required />
            {manualForm.sessionType === 'online' && (
              <Input label="Meeting Link (Optional)" type="url" value={manualForm.meetingLink} onChange={(e) => setManualForm({ ...manualForm, meetingLink: e.target.value })} placeholder="https://meet.google.com/..." />
            )}
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={manualForm.confirmImmediately}
                onChange={(e) => setManualForm({ ...manualForm, confirmImmediately: e.target.checked })}
              />
              Confirm immediately &amp; email appointment slip to patient
            </label>
            <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
              <Button type="button" variant="secondary" size="sm" onClick={() => setManualModal(false)}>Cancel</Button>
              <Button type="submit" size="sm" loading={actionLoading === 'manual'}>Create Booking</Button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
