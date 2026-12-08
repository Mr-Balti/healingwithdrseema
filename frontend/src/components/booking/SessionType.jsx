import { Video, MapPin } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { useSettings } from '../../context/SettingsContext.jsx';

export default function SessionType({ therapist, value, onChange }) {
  const { settings } = useSettings();
  const currency = settings.currency || 'PKR';
  const duration = settings.sessionDurationMinutes || 40;
  const onlineFee = therapist.onlineFee > 0 ? therapist.onlineFee : (settings.onlineFee || 0);
  const clinicFee = therapist.clinicFee > 0 ? therapist.clinicFee : (settings.clinicFee || 0);
  const clinicAddress = therapist.clinicAddress || settings.clinicAddress;

  const canOnline = settings.onlineEnabled !== false && onlineFee > 0;
  const canClinic = settings.clinicEnabled !== false && clinicFee > 0 && Boolean(clinicAddress);

  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend><h3 style={{ margin: '0 0 0.5rem' }}>1. Select Consultation Mode</h3></legend>
      <div className="choice-row">
        <button type="button" className="choice" aria-pressed={value === 'online'} disabled={!canOnline} onClick={() => onChange('online')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '1.05rem' }}>
              <Video size={18} color="var(--teal-strong)" /> {settings.onlineLabel || 'Online Video Call'}
            </strong>
            <span style={{ fontWeight: 700, color: 'var(--teal-strong)' }}>
              {canOnline ? formatCurrency(onlineFee, currency) : 'Unavailable'}
            </span>
          </div>
          <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
            {duration}-minute session &middot; {settings.onlineDescription || 'Private encrypted Google Meet consultation from home.'}
          </span>
        </button>

        <button type="button" className="choice" aria-pressed={value === 'clinic'} disabled={!canClinic} onClick={() => onChange('clinic')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '1.05rem' }}>
              <MapPin size={18} color="var(--teal-strong)" /> {settings.clinicLabel || 'In-Clinic Visit'}
            </strong>
            <span style={{ fontWeight: 700, color: 'var(--teal-strong)' }}>
              {canClinic ? formatCurrency(clinicFee, currency) : 'Unavailable'}
            </span>
          </div>
          <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
            {duration}-minute session &middot; {settings.clinicDescription || clinicAddress}
          </span>
        </button>
      </div>
    </fieldset>
  );
}
