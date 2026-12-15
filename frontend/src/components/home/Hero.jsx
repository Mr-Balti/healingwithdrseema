import { Brain, ShieldCheck, Award, Clock } from 'lucide-react';
import Button from '../common/Button.jsx';
import ImageWithFallback from '../common/ImageWithFallback.jsx';
import { useSettings } from '../../context/SettingsContext.jsx';

export default function Hero() {
  const { settings } = useSettings();
  const duration = settings.sessionDurationMinutes || 40;
  const consultant = settings.consultantName || 'Dr. Seema Ahmed';
  const title = settings.consultantTitle || 'Consultant Clinical Psychologist | Ph.D. (UK)';

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container hero-grid">
        <div className="hero-text">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.3rem 0.8rem', background: '#fff', borderRadius: '999px', fontSize: '0.85rem', fontWeight: 600, color: 'var(--teal-strong)', marginBottom: '1.25rem', boxShadow: '0 2px 6px rgba(0,0,0,0.05)' }}>
            <Award size={15} /> {settings.heroBadgeText || `${consultant} · ${title}`}
          </div>
          <h1 id="hero-title" style={{ marginBottom: '1rem' }}>
            {settings.heroTitle || 'Restore Emotional Balance & Inner Calm.'}
          </h1>
          <p style={{ fontSize: '1.15rem', lineHeight: 1.6, marginBottom: '1.75rem' }}>
            {settings.heroSubtitle ||
              `Exclusive, evidence-based psychological consultancy tailored for discerning clientele. Schedule strictly confidential ${duration}-minute sessions online via secure video call or visit our private clinic in F-8 Markaz, Islamabad.`}
          </p>
          <div className="btn-row" style={{ marginBottom: '2rem' }}>
            <Button to="/book">{settings.heroPrimaryButtonText || 'Book Consultation'}</Button>
            <Button to="/about" variant="secondary">{settings.heroSecondaryButtonText || `About ${consultant}`}</Button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', fontSize: '0.9rem', color: 'var(--teal-dark)', fontWeight: 600 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><ShieldCheck size={16} color="var(--teal-strong)" /> 100% Confidential</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Clock size={16} color="var(--teal-strong)" /> {duration}-Min Private Sessions</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Award size={16} color="var(--teal-strong)" /> Ph.D. Trauma Specialist (UK)</span>
          </div>
        </div>
        <div className="hero-media">
          <ImageWithFallback src="/images/dr-seema-hero.webp" loading="eager" fetchPriority="high" width="720" height="860" alt="Dr. Seema Ahmed, clinical psychologist, in her Islamabad clinic" fallback={<Brain size={96} strokeWidth={1.25} aria-hidden="true" />} />
        </div>
      </div>
    </section>
  );
}
