import { Link } from 'react-router-dom';
import Button from '../common/Button.jsx';
import ErrorMessage from '../common/ErrorMessage.jsx';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDateTime } from '../../utils/formatDate.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { Clock, Lock } from 'lucide-react';

export default function BookingSummary({ therapist, slot, sessionType, onConfirm, loading, error }) {
  const { settings } = useSettings();
  const currency = settings.currency || 'PKR';
  const holdMins = settings.reservationHoldMinutes || 10;

  const fee =
    sessionType === 'online'
      ? (therapist?.onlineFee || settings.onlineFee || 10000)
      : sessionType === 'clinic'
        ? (therapist?.clinicFee || settings.clinicFee || 10000)
        : 0;

  const slotDuration = slot?.startTime && slot?.endTime
    ? Math.max(15, Math.round((new Date(slot.endTime) - new Date(slot.startTime)) / 60000))
    : (settings.sessionDurationMinutes || 40);

  return (
    <aside className="summary" aria-label="Booking summary">
      <h3 style={{ marginTop: 0, borderBottom: '1px solid var(--line)', paddingBottom: '0.75rem' }}>Consultation Summary</h3>
      <dl>
        <dt>Consultant</dt>
        <dd>{therapist?.professionalName || settings.consultantName || 'Dr. Seema Ahmed'}</dd>

        <dt>Consultation Mode</dt>
        <dd>
          {sessionType
            ? (sessionType === 'online' ? `🌐 ${settings.onlineLabel || 'Online Video Call'}` : `🏥 ${settings.clinicLabel || 'In-Clinic Visit'}`)
            : 'Not chosen'}
        </dd>

        <dt>Date &amp; Time Slot</dt>
        <dd>{slot ? formatDateTime(slot.startTime) : 'Select an open slot'}</dd>

        <dt>Duration</dt>
        <dd>{slotDuration} Minutes Private Clinical Session</dd>
      </dl>

      <div className="total">
        <span>Consultation Fee</span>
        <span style={{ color: 'var(--teal-strong)' }}>{sessionType ? formatCurrency(fee, currency) : '-'}</span>
      </div>

      <div style={{ background: 'var(--mint)', padding: '0.85rem', borderRadius: 'var(--r-sm)', marginBottom: '1.25rem', fontSize: '0.86rem', color: 'var(--teal-dark)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, marginBottom: '0.25rem' }}>
          <Clock size={16} /> {holdMins}-Minute Lock Guarantee
        </div>
        <span>When you proceed, your chosen slot is locked with a {holdMins}-min reservation token so no one else can book it while you pay.</span>
      </div>

      <ErrorMessage>{error}</ErrorMessage>

      <Button onClick={onConfirm} disabled={!slot || !sessionType} loading={loading} style={{ width: '100%' }}>
        <Lock size={16} /> Lock Slot ({holdMins} Mins) &amp; Proceed
      </Button>

      <p className="hint" style={{ marginTop: '0.85rem', fontSize: '0.82rem', textAlign: 'center' }}>
        Fee cancellation and other rules: <Link to="/refund-policy">clinic policy</Link>.
      </p>
    </aside>
  );
}
