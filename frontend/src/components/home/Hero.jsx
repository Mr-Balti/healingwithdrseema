import { Brain, ShieldCheck, Award, Clock } from 'lucide-react';
import Button from '../common/Button.jsx';
import ImageWithFallback from '../common/ImageWithFallback.jsx';

export default function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container hero-grid">
        <div className="hero-text">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.3rem 0.8rem', background: '#fff', borderRadius: '999px', fontSize: '0.85rem', fontWeight: 600, color: 'var(--teal-strong)', marginBottom: '1.25rem', boxShadow: '0 2px 6px rgba(0,0,0,0.05)' }}>
            <Award size={15} /> Dr. Seema Ahmed · Consultant Clinical Psychologist | Ph.D. (UK)
          </div>
          <h1 id="hero-title" style={{ marginBottom: '1rem' }}>Restore Emotional Balance & Inner Calm.</h1>
          <p style={{ fontSize: '1.15rem', lineHeight: 1.6, marginBottom: '1.75rem' }}>
            Exclusive, evidence-based psychological consultancy tailored for discerning clientele. 
            Schedule strictly confidential 40-minute sessions online via secure video call or visit our
             private clinic in F-8 Markaz, Islamabad.
          </p>
          <div className="btn-row" style={{ marginBottom: '2rem' }}>
            <Button to="/book">Book Consultation</Button>
            <Button to="/about" variant="secondary">About Dr. Seema Ahmed</Button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', fontSize: '0.9rem', color: 'var(--teal-dark)', fontWeight: 600 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><ShieldCheck size={16} color="var(--teal-strong)" /> 100% Confidential</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Clock size={16} color="var(--teal-strong)" /> 40-Min Private Sessions</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Award size={16} color="var(--teal-strong)" /> Ph.D. Trauma Specialist (UK)</span>
          </div>
        </div>
        <div className="hero-media">
          <ImageWithFallback src="/images/dr-seema-hero.webp" alt="Dr. Seema consulting with a patient in a calming clinical office" fallback={<Brain size={96} strokeWidth={1.25} aria-hidden="true" />} />
        </div>
      </div>
    </section>
  );
}
