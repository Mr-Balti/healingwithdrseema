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
    <section
      className="hero"
      aria-labelledby="hero-title"
      style={settings.backgroundImageUrl ? {
        backgroundImage: `linear-gradient(rgba(248,246,241,.88), rgba(248,246,241,.94)), url(${settings.backgroundImageUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      } : undefined}
    >
      <div className="container hero-grid">
        <div className="hero-text">
          <div className="hero-eyebrow">
            {settings.heroBadgeText || `${consultant} · ${title}`}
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
          <div className="hero-trust">
            <span><ShieldCheck size={16} /> 100% Confidential</span>
            <span><Clock size={16} /> {duration}-Min Private Sessions</span>
            <span><Award size={16} /> Ph.D. Trauma Specialist (UK)</span>
          </div>
        </div>
        <div className="hero-media">
          <ImageWithFallback src={settings.heroImageUrl || "/images/dr-seema-hero.webp"} loading="eager" fetchPriority="high" width="720" height="860" alt="Dr. Seema Ahmed, clinical psychologist, in her Islamabad clinic" fallback={<Brain size={96} strokeWidth={1.25} aria-hidden="true" />} />
          <span className="hero-caption">{consultant}, Ph.D. (UK)</span>
        </div>
      </div>
    </section>
  );
}
