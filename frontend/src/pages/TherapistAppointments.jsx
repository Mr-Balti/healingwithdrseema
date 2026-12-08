import { useState } from 'react';
import { appointmentService } from '../services/appointmentService.js';
import useAsync from '../hooks/useAsync.js';
import { useToast, useConfirm } from '../context/UIContext.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { formatDateTime } from '../utils/formatDate.js';
import { statusLabel, statusTone } from '../utils/roles.js';

export default function TherapistAppointments() {
  const { data, loading, error, reload } = useAsync(() => appointmentService.forTherapist(), []);
  const toast = useToast();
  const confirm = useConfirm();
  const [msg, setMsg] = useState({ error: '', ok: '' });
  const [edit, setEdit] = useState(null); // { id, meetingLink, instructions }

  if (loading) return <Loader />;
  if (error) return <ErrorMessage>{error}</ErrorMessage>;

  const act = async (fn, okText) => {
    try { await fn(); setMsg({ error: '', ok: okText }); toast.success(okText); reload(); }
    catch (err) { setMsg({ error: err.message, ok: '' }); toast.error(err.message); }
  };

  const saveSession = (e) => {
    e.preventDefault();
    const { id, meetingLink, instructions } = edit;
    act(() => appointmentService.setSession(id, { meetingLink, instructions }), 'Session details saved.').then(() => setEdit(null));
  };

  return (
    <>
      <h1>Appointments</h1>
      <ErrorMessage>{msg.error}</ErrorMessage><ErrorMessage tone="ok">{msg.ok}</ErrorMessage>
      {!data.items.length ? <EmptyState title="No appointments yet" text="Confirmed bookings from patients will appear here." /> : (
        <div className="list">{data.items.map((a) => (
          <div className="item" key={a._id} style={{ alignItems: 'flex-start' }}>
            <div>
              <h3>{a.patient?.name || 'Patient'}</h3>
              <p>{formatDateTime(a.startTime)} - {a.sessionType === 'online' ? 'Online' : 'In clinic'}</p>
              <span className={`badge ${statusTone(a.bookingStatus)}`}>{statusLabel(a.bookingStatus)}</span>
              {a.sessionDetails?.meetingLink && <p>Link: {a.sessionDetails.meetingLink}</p>}
              {edit?.id === a._id && (
                <form onSubmit={saveSession} style={{ marginTop: '.75rem', width: '100%', minWidth: 0 }}>
                  {a.sessionType === 'online' && <Input label="Meeting link" type="url" value={edit.meetingLink} onChange={(e) => setEdit({ ...edit, meetingLink: e.target.value })} placeholder="https://..." />}
                  <Input label="Instructions for the patient" as="textarea" value={edit.instructions} onChange={(e) => setEdit({ ...edit, instructions: e.target.value })} />
                  <div className="btn-row"><Button type="submit" size="sm">Save</Button><Button size="sm" variant="ghost" onClick={() => setEdit(null)}>Close</Button></div>
                </form>
              )}
            </div>
            {a.bookingStatus === 'confirmed' && (
              <div className="btn-row">
                <Button size="sm" variant="secondary" onClick={() => setEdit({ id: a._id, meetingLink: a.sessionDetails?.meetingLink || '', instructions: a.sessionDetails?.instructions || '' })}>Session details</Button>
                {new Date(a.startTime) <= new Date() ? (
                  <>
                    <Button size="sm" onClick={() => act(() => appointmentService.setStatus(a._id, 'completed'), 'Marked as completed.')}>Mark completed</Button>
                    <Button size="sm" variant="ghost" onClick={() => act(() => appointmentService.setStatus(a._id, 'no_show'), 'Marked as no show.')}>No show</Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Cancel Appointment?',
                        message: 'Cancel this appointment? The patient will be offered a full refund.',
                        confirmText: 'Yes, Cancel',
                        tone: 'danger',
                      });
                      if (ok) act(() => appointmentService.setStatus(a._id, 'cancelled_by_therapist'), 'Appointment cancelled.');
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            )}
          </div>
        ))}</div>
      )}
    </>
  );
}
