import { useState } from 'react';
import { Search, X, FileText } from 'lucide-react';
import { appointmentService } from '../../services/appointmentService.js';
import { formatDateTime } from '../../utils/formatDate.js';
import { statusLabel, statusTone } from '../../utils/roles.js';
import Button from './Button.jsx';
import ErrorMessage from './ErrorMessage.jsx';

const STATUS_HELP = {
  pending_payment: 'We are waiting for your payment receipt.',
  pending_review: 'Your payment receipt was received. The clinic is verifying it — you will get a confirmation soon.',
  confirmed: 'Your appointment is confirmed. Your session details were sent to your email.',
  completed: 'This session has been completed.',
  no_show: 'This session was marked as missed.',
  cancelled_by_patient: 'This appointment was cancelled.',
  cancelled_by_therapist: 'This appointment was cancelled by the clinic. Please contact us if you paid.',
  expired: 'This booking expired because payment was not completed in time.',
};

export default function TrackStatusModal({ open, onClose }) {
  const [refId, setRefId] = useState('');
  const [verify, setVerify] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  if (!open) return null;

  const close = () => { setResult(null); setError(''); onClose(); };

  const handleTrack = async (e) => {
    e.preventDefault();
    if (!refId.trim()) return setError('Please enter your Appointment Reference ID.');
    if (!verify.trim()) return setError('Please also enter the last 4 digits of your mobile number, or your name as entered at booking.');
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const { appointment } = await appointmentService.track(refId.trim(), verify.trim());
      setResult(appointment);
    } catch (err) {
      setError(err.message || 'Appointment not found. Please check your Reference ID.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="form-card modal-card" role="dialog" aria-modal="true" aria-label="Track appointment status" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={close} aria-label="Close" className="modal-close">
          <X size={22} />
        </button>

        <div className="modal-title">
          <div className="modal-icon"><FileText size={20} /></div>
          <h3>Track Appointment Status</h3>
        </div>

        <p className="modal-help">
          Enter your Appointment Reference ID (e.g., <strong>SEM-100024-PK</strong>) and one detail from your
          booking — the <strong>last 4 digits of your mobile number</strong> or your <strong>name</strong> — to check your status.
        </p>

        {error && <div style={{ marginBottom: '1rem' }}><ErrorMessage>{error}</ErrorMessage></div>}

        <form onSubmit={handleTrack}>
          <label htmlFor="track-ref" className="modal-label">Appointment Reference ID *</label>
          <div className="modal-input-wrap">
            <Search size={18} className="modal-input-icon" />
            <input
              id="track-ref"
              className="modal-input"
              type="text"
              value={refId}
              onChange={(e) => setRefId(e.target.value)}
              placeholder="SEM-000000-PK"
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={40}
            />
          </div>
          <label htmlFor="track-verify" className="modal-label">Mobile last 4 digits OR your name *</label>
          <div className="modal-input-wrap">
            <input
              id="track-verify"
              className="modal-input"
              type="text"
              value={verify}
              onChange={(e) => setVerify(e.target.value)}
              placeholder="e.g. 1234  or  Ayesha Khan"
              autoComplete="off"
              maxLength={60}
            />
          </div>
          <Button type="submit" loading={loading} style={{ width: '100%', justifyContent: 'center', padding: '0.85rem' }}>
            Check Status
          </Button>
        </form>

        {result && (
          <div className="track-result" aria-live="polite">
            <div className="track-result-head">
              <strong>{result.ticketNumber}</strong>
              <span className={`badge ${statusTone(result.bookingStatus)}`}>{statusLabel(result.bookingStatus)}</span>
            </div>
            <p>{STATUS_HELP[result.bookingStatus] || 'Your booking is being processed.'}</p>
            <dl>
              {result.therapist?.professionalName && (<><dt>Consultant</dt><dd>{result.therapist.professionalName}</dd></>)}
              <dt>Session</dt><dd>{result.sessionType === 'online' ? 'Online video consultation' : 'In-clinic visit'}</dd>
              <dt>Date &amp; time</dt><dd>{formatDateTime(result.startTime)}</dd>
            </dl>
            <p className="track-note">For your privacy, personal details and payment slips are only shown to the booking owner.</p>
          </div>
        )}
      </div>
    </div>
  );
}
