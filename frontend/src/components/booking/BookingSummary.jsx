import { Link } from 'react-router-dom';
import Button from '../common/Button.jsx';
import ErrorMessage from '../common/ErrorMessage.jsx';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { formatDateTime } from '../../utils/formatDate.js';
import { Clock, ShieldCheck, Lock, CheckCircle2 } from 'lucide-react';

export default function BookingSummary({ therapist, slot, sessionType, onConfirm, loading, error, isWhatsappChecked }) {
  const fee = sessionType === 'online' ? (therapist?.onlineFee || 10000) : sessionType === 'clinic' ? (therapist?.clinicFee || 10000) : 0;
  return (
    <aside className="summary" aria-label="Booking summary">
      <h3 style={{ marginTop: 0, borderBottom: '1px solid var(--line)', paddingBottom: '0.75rem' }}>Consultation Summary</h3>
      <dl>
        <dt>Consultant</dt>
        <dd>{therapist?.professionalName || 'Dr. Seema Ahmed'}</dd>

        <dt>Consultation Mode</dt>
        <dd>{sessionType ? (sessionType === 'online' ? '🌐 Online Video Call (Google Meet)' : '🏥 In-Clinic Visit (F-8 Islamabad)') : 'Not chosen'}</dd>

        <dt>Date & Time Slot</dt>
        <dd>{slot ? formatDateTime(slot.startTime) : 'Select an open slot'}</dd>

        <dt>Duration</dt>
        <dd>40 Minutes Private Clinical Session</dd>
      </dl>

      <div className="total">
        <span>Consultation Fee</span>
        <span style={{ color: 'var(--teal-strong)' }}>{sessionType ? formatCurrency(fee) : '-'}</span>
      </div>

      <div style={{ background: 'var(--mint)', padding: '0.85rem', borderRadius: 'var(--r-sm)', marginBottom: '1.25rem', fontSize: '0.86rem', color: 'var(--teal-dark)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, marginBottom: '0.25rem' }}>
          <Clock size={16} /> 10-Minute Lock Guarantee
        </div>
        <span>When you proceed, your chosen slot is locked with a 10-min reservation token so no one else can book it while you pay.</span>
      </div>

      <ErrorMessage>{error}</ErrorMessage>

      <Button onClick={onConfirm} disabled={!slot || !sessionType} loading={loading} style={{ width: '100%' }}>
        <Lock size={16} /> Lock Slot (10 Mins) & Proceed
      </Button>

      <p className="hint" style={{ marginTop: '0.85rem', fontSize: '0.82rem', textAlign: 'center' }}>
        Fee cancellation and other rule. <Link to="/refund-policy">clinic policy</Link>.
      </p>
    </aside>
  );
}
