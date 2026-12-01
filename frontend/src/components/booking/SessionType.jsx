import { Video, MapPin } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';

export default function SessionType({ therapist, value, onChange }) {
  const canClinic = therapist.clinicFee > 0 && therapist.clinicAddress;
  const canOnline = therapist.onlineFee > 0;
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend><h3 style={{ margin: '0 0 0.5rem' }}>1. Select Consultation Mode</h3></legend>
      <div className="choice-row">
        <button type="button" className="choice" aria-pressed={value === 'online'} disabled={!canOnline} onClick={() => onChange('online')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '1.05rem' }}>
              <Video size={18} color="var(--teal-strong)" /> Online Video Call
            </strong>
            <span style={{ fontWeight: 700, color: 'var(--teal-strong)' }}>{canOnline ? formatCurrency(therapist.onlineFee) : 'Not offered'}</span>
          </div>
          <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Private 40-minute encrypted Google Meet consultation from home.</span>
        </button>

        <button type="button" className="choice" aria-pressed={value === 'clinic'} disabled={!canClinic} onClick={() => onChange('clinic')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '1.05rem' }}>
              <MapPin size={18} color="var(--teal-strong)" /> In-Clinic Visit
            </strong>
            <span style={{ fontWeight: 700, color: 'var(--teal-strong)' }}>{canClinic ? formatCurrency(therapist.clinicFee) : 'Not offered'}</span>
          </div>
          <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Exclusive 40-minute visit at Dr. Seema Ahmed's clinic in F-8 Markaz, Islamabad.</span>
        </button>
      </div>
    </fieldset>
  );
}
