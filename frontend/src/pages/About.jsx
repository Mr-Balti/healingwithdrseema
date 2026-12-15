import { Link } from 'react-router-dom';
import Button from '../components/common/Button.jsx';
import { Award, ShieldCheck, HeartHandshake, CheckCircle } from 'lucide-react';
import { useSettings } from '../context/SettingsContext.jsx';

export default function About() {
  const { settings } = useSettings();
  return (
    <>
      <div className="page-head">
        <div className="container">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.4rem', flexWrap: 'wrap' }}>
            <img
              src={settings.profileImageUrl || '/images/dr-seema.jpg'}
              alt="Dr. Seema Ahmed"
              style={{ width: 112, height: 112, borderRadius: '50%', objectFit: 'cover', border: '1px solid rgba(180,146,90,.6)', boxShadow: '0 0 0 5px rgba(180,146,90,.13), 0 16px 36px rgba(22,35,46,.12)' }}
            />
            <div>
              <h1 style={{ marginBottom: '.35rem' }}>{settings.aboutTitle || 'About Dr. Seema Ahmed'}</h1>
              <p style={{ margin: 0 }}>Consultant Clinical Psychologist &amp; Traumatologist | Ph.D. in Trauma &amp; Psychosocial Wellbeing (UK)</p>
            </div>
          </div>
        </div>
      </div>
      <div className="container page-body prose">
        {settings.aboutBody && (
          <p style={{ fontSize: '1.15rem', lineHeight: 1.7, whiteSpace: 'pre-line' }}>{settings.aboutBody}</p>
        )}
        <p style={{ fontSize: '1.15rem', lineHeight: 1.7 }}>
          Dr. Seema Ahmed (Ph.D., UK) is a Senior Consultant Clinical Psychologist and Traumatologist with over 20 years of interdisciplinary experience across clinical psychotherapy, UK National Health Service (NHS) practice, higher education, and international humanitarian mental health. She serves as Assistant Professor and Clinic Supervisor at Shifa Tameer-e-Millat University (STMU), Islamabad, and has advised global organizations including UNHCR, the World Bank, WHO, ICRC, Save the Children, and GIZ.
        </p>

        <h2>Brand Philosophy &amp; Exclusive Private Practice</h2>
        <p>
          Grounded in British clinical standards and trauma-informed, culturally responsive care, Dr. Seema Ahmed integrates evidence-based psychotherapy—such as Cognitive Behavioral Therapy (CBT), Acceptance and Commitment Therapy (ACT), Positive Affect Treatment (PAT), and mindfulness—with holistic mind–body wellbeing. Her private consultancy is dedicated exclusively to discerning and elite clientele seeking strictly confidential, bespoke 40-minute consultations.
        </p>

        <h2>Core Specializations &amp; Therapeutic Approach</h2>
        <p>
          Dr. Seema Ahmed structures her clinical work around evidence-based trauma recovery and personal wellbeing:
        </p>
        <ul>
          <li><strong>Trauma &amp; Psychosocial Wellbeing</strong> – Complex trauma, PTSD, childhood and relational trauma, abuse recovery, disaster psychology, and grief &amp; loss counseling.</li>
          <li><strong>Mood, Anxiety &amp; Relational Care</strong> – Clinical intervention for anxiety disorders, major depression, relationship &amp; family therapy, and adolescent/child mental health.</li>
          <li><strong>Executive Mentoring &amp; Mind–Body Integration</strong> – Confidential life mentoring for executives, entrepreneurs, and diplomats alongside mindfulness-based and integrative healing practices.</li>
        </ul>

        <h2>Academic Credentials &amp; International Experience</h2>
        <ul>
          <li><strong>Ph.D. in Trauma and Psychosocial Wellbeing</strong> – Northumbria University, Newcastle upon Tyne, United Kingdom</li>
          <li><strong>M.Sc. in Clinical Psychology</strong> – University of Peshawar, Pakistan</li>
          <li><strong>UK Clinical Practice (NHS)</strong> – Clinical psychology practice with the National Health Service (NHS) in Edinburgh, Scotland, and community trauma work in North East England</li>
          <li><strong>Assistant Professor &amp; Clinic Supervisor</strong> – Psychological Services Clinic, Shifa Tameer-e-Millat University (STMU), Islamabad</li>
          <li><strong>International MHPSS Specialist &amp; Consultant</strong> – Mental Health and Psychosocial Support advisory with UNHCR, World Bank, WHO, ICRC, Save the Children, and GIZ</li>
        </ul>

        <h2>Confidentiality &amp; Discreet Safe Space</h2>
        <p>
          Designed for clients who require utmost privacy and discretion, every 40-minute consultation—whether conducted via encrypted video call or in-person in Islamabad—is held under strict clinical confidentiality. Your identity, discussion points, and clinical records are never disclosed to third parties.
        </p>

        <h2>Private Consultation Modes (40-Minute Sessions · PKR 10,000)</h2>
        <div className="about-stats">
          <div style={{ background: 'var(--aqua)', padding: '1.25rem', borderRadius: 'var(--r-md)' }}>
            <h3 style={{ margin: '0 0 0.5rem' }}>Online Consultations — PKR 10,000</h3>
            <p style={{ margin: 0, fontSize: '0.95rem' }}>Private, encrypted 40-minute Google Meet sessions accessible from anywhere in Pakistan and overseas.</p>
          </div>
          <div style={{ background: 'var(--mint)', padding: '1.25rem', borderRadius: 'var(--r-md)' }}>
            <h3 style={{ margin: '0 0 0.5rem' }}>In-Clinic Consultations — PKR 10,000</h3>
            <p style={{ margin: 0, fontSize: '0.95rem' }}>Exclusive in-person consultations at {settings.clinicAddress}.</p>
          </div>
        </div>

        <p style={{ marginTop: '2rem' }}>
          <Button to="/book">Book a Consultation with Dr. Seema Ahmed</Button>
        </p>
      </div>
    </>
  );
}