import { ShieldCheck, Lock, BadgeCheck } from 'lucide-react';

export default function TrustSection() {
  return (
    <section className="section section-aqua" aria-labelledby="trust-title">
      <div className="container">
        <div className="section-head"><h2 id="trust-title">Clinical Standards & Ethical Care</h2></div>
        <div className="cards">
          <article className="card">
            <div className="icon"><BadgeCheck aria-hidden="true" /></div>
            <h3>UK-Trained Specialist</h3>
            <p>Dr. Seema Ahmed holds a Ph.D. in Trauma &amp; Psychosocial Wellbeing (Northumbria University, UK) with 20+ years of NHS, academic, and international clinical experience.</p>
          </article>
          <article className="card">
            <div className="icon"><Lock aria-hidden="true" /></div>
            <h3>100% Confidential</h3>
            <p>Designed for elite and discerning clientele requiring utmost discretion. Encrypted video calls and strictly private clinical records.</p>
          </article>
          <article className="card">
            <div className="icon"><ShieldCheck aria-hidden="true" /></div>
            <h3>Transparent Private Fee</h3>
            <p>Fixed consultation fee of PKR 10,000 per 40-minute session with instant digital confirmations and WhatsApp booking details.</p>
          </article>
        </div>
        <p style={{ marginTop: '1.5rem', fontSize: '0.9rem', color: 'var(--muted)' }}>
          Dr. Seema Psychological Consultancy operates as a planned outpatient mental health practice.
           In acute crises, please reach out to emergency services.
        </p>
      </div>
    </section>
  );
}
