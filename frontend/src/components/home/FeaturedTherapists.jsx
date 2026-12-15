import { therapistService } from '../../services/therapistService.js';
import useAsync from '../../hooks/useAsync.js';
import Button from '../common/Button.jsx';
import Loader from '../common/Loader.jsx';
import { Award, CheckCircle, MapPin, Video, Calendar, ShieldCheck } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { useSettings } from '../../context/SettingsContext.jsx';

export default function FeaturedTherapists() {
  const { settings } = useSettings();
  const { data, loading, error } = useAsync(() => therapistService.primary(), []);

  if (loading) return <div className="container" style={{ padding: '2rem 0' }}><Loader label="Loading consultant profile..." /></div>;
  const consultant = data?.consultant || data?.therapist;

  return (
    <section className="section section-mint" aria-labelledby="consultant-title">
      <div className="container">
        <div className="section-head">
          <h2 id="consultant-title">About Your Consultant</h2>
          <p>Dedicated exclusively to providing empathetic, evidence-based psychological consultancy.</p>
        </div>

        <div style={{ background: '#fff', borderRadius: 'var(--r-md)', padding: '2rem', border: '1px solid var(--line)', boxShadow: 'var(--shadow)' }}>
          <div className="featured-head">
            <div className="featured-avatar">
              <img
                src={settings.profileImageUrl || '/images/dr-seema.jpg'}   
                alt="Dr. Seema"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={(e) => { e.target.style.display = 'none'; }}
              />
            </div>


            <div>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
                <h3 style={{ fontSize: '1.75rem', margin: 0, color: 'var(--teal-dark)' }}>{consultant?.professionalName || 'Dr. Seema Ahmed'}</h3>
                <span className="badge badge-ok"><CheckCircle size={14} /> Verified Consultant</span>
              </div>
              <p style={{ color: 'var(--teal-strong)', fontWeight: 600, fontSize: '1.05rem', margin: '0 0 1rem' }}>
                Consultant Clinical Psychologist &amp; Traumatologist ({consultant?.experienceYears || 20}+ Years Experience)
              </p>
              <p style={{ color: 'var(--ink)', lineHeight: 1.6, marginBottom: '1.25rem' }}>
      {consultant?.bio || 'Dr. Seema Ahmed (Ph.D., UK) is a Senior Consultant Clinical Psychologist and Traumatologist with over 20 years of clinical, NHS (Edinburgh, UK), academic, and international humanitarian experience (UNHCR, World Bank, WHO, ICRC). Offering exclusive, strictly confidential 40-minute private consultations for discerning and elite clientele.'}
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '1rem', background: 'var(--cream)', padding: '1rem', borderRadius: 'var(--r-sm)', marginBottom: '1.5rem' }}>
                <div>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--teal-dark)' }}><Award size={16} /> Key Qualifications</strong>
                  <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem', fontSize: '0.88rem', color: 'var(--muted)' }}>
                    {consultant?.qualifications?.length ? (
                      consultant.qualifications.slice(0, 4).map((q, i) => (
                        <li key={i}>{q.title}{q.institution ? ` — ${q.institution}` : ''}</li>
                      ))
                    ) : (
                      <>
                        <li>Ph.D. in Trauma &amp; Psychosocial Wellbeing (Northumbria University, UK)</li>
                        <li>M.Sc. in Clinical Psychology (University of Peshawar)</li>
                        <li>Clinical Practice (NHS, Edinburgh, UK) &amp; STMU Islamabad</li>
                      </>
                    )}
                  </ul>
                </div>
                <div>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--teal-dark)' }}><MapPin size={16} /> Private Consultation (40 Mins)</strong>
                  <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem', fontSize: '0.88rem', color: 'var(--muted)' }}>
                    <li>Online Video (40 min): {formatCurrency(consultant?.onlineFee || 10000)}</li>
                    <li>Clinic Visit (40 min): {formatCurrency(consultant?.clinicFee || 10000)}</li>
                    <li>Location: {settings.clinicAddress}</li>
                  </ul>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                <Button to="/book"><Calendar size={18} /> Book Consultation with Dr. Seema Ahmed</Button>
                <Button to="/about" variant="secondary">Full Biography &amp; Education</Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
