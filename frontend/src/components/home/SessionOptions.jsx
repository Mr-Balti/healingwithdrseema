import { Video, MapPin } from 'lucide-react';
import Button from '../common/Button.jsx';
import { useSettings } from '../../context/SettingsContext.jsx';
import { formatCurrency } from '../../utils/formatCurrency.js';

export default function SessionOptions() {
  const { settings } = useSettings();
  const duration = settings.sessionDurationMinutes || 40;
  const currency = settings.currency || 'PKR';
  const consultant = settings.consultantName || 'Dr. Seema Ahmed';

  return (
    <section className="section section-white" aria-labelledby="options-title">
      <div className="container">
        <div className="section-head">
          <h2 id="options-title">Two Private Consultation Modes</h2>
          <p>
            Choose the format that works best for your schedule and discretion. Both options are exclusive {duration}-minute private sessions directly with {consultant}.
          </p>
        </div>
        <div className="cards">
          {settings.onlineEnabled !== false && (
            <article className="card" style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="icon"><Video aria-hidden="true" /></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem', marginBottom: '0.25rem' }}>
                <h3 style={{ margin: 0 }}>{settings.onlineLabel || 'Online Video Consultation'}</h3>
                <span style={{ fontWeight: 700, color: 'var(--teal-strong)', whiteSpace: 'nowrap' }}>
                  {formatCurrency(settings.onlineFee ?? 10000, currency)}
                </span>
              </div>
              <p style={{ flex: 1, color: 'var(--muted)', fontSize: '0.95rem' }}>
                Meet {consultant} for a private {duration}-minute session from anywhere in Pakistan or abroad.{' '}
                {settings.onlineDescription || 'Receive a dedicated Google Meet video link on your confirmed appointment slip and via email/WhatsApp.'}
              </p>
              <Button to="/book?mode=online" variant="primary" size="sm" style={{ marginTop: '1rem' }}>
                Book Online Consultation
              </Button>
            </article>
          )}

          {settings.clinicEnabled !== false && (
            <article className="card" style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="icon"><MapPin aria-hidden="true" /></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem', marginBottom: '0.25rem' }}>
                <h3 style={{ margin: 0 }}>{settings.clinicLabel || 'In-Clinic Consultation'}</h3>
                <span style={{ fontWeight: 700, color: 'var(--teal-strong)', whiteSpace: 'nowrap' }}>
                  {formatCurrency(settings.clinicFee ?? 10000, currency)}
                </span>
              </div>
              <p style={{ flex: 1, color: 'var(--muted)', fontSize: '0.95rem' }}>
                Visit {consultant} in person for an exclusive {duration}-minute consultation.{' '}
                {settings.clinicDescription || 'Receive an official appointment slip with GPS directions and arrival instructions.'}
              </p>
              <Button to="/book?mode=clinic" variant="secondary" size="sm" style={{ marginTop: '1rem' }}>
                Book In-Clinic Visit
              </Button>
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
