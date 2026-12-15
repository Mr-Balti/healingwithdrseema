import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/authService.js';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import { Send, MapPin, Phone, Mail, Clock } from 'lucide-react';
import { useSettings } from '../context/SettingsContext.jsx';
import SocialLinks from '../components/SocialLinks.jsx';

export default function Contact() {
  const { settings } = useSettings();
  const navigate = useNavigate();
  const [f, setF] = useState({ name: '', email: '', subject: '', message: '' });
  const [state, setState] = useState({ loading: false, error: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setState({ loading: true, error: '' });
    try {
      const r = await authService.contact(f);
      // HCI Don Norman Principle: Immediately provide clear closure and status via dedicated confirmation screen
      navigate('/contact-success', {
        state: {
          name: f.name,
          email: f.email,
          subject: f.subject,
          message: f.message,
          referenceId: r.referenceId,
          createdAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      setState({ loading: false, error: err.message });
    }
  };

  return (
    <>
      <div className="page-head">
        <div className="container">
          <h1>{settings.contactTitle || 'Contact & Patient Feedback'}</h1>
          <p>Have an inquiry, booking question, or feedback for Dr. Seema? Send us a confidential message.</p>
        </div>
      </div>
      <div className="container page-body">
        <div className="contact-grid">
          <form className="form-card" onSubmit={submit}>
            <ErrorMessage>{state.error}</ErrorMessage>
            <div className="grid-2">
              <Input label="Your Full Name" value={f.name} onChange={set('name')} required minLength={2} autoComplete="name" placeholder="e.g. Ayesha Khan" />
              <Input label="Email Address" type="email" value={f.email} onChange={set('email')} required autoComplete="email" placeholder="e.g. ayesha@example.com" />
            </div>
            <Input label="Subject / Purpose of Inquiry" value={f.subject} onChange={set('subject')} required minLength={3} placeholder="e.g. Consultation inquiry or question" />
            <Input label="Your Message / Feedback" as="textarea" value={f.message} onChange={set('message')} required minLength={10} hint="Please do not include acute emergency details here." placeholder="Write your questions or feedback here..." />
            <Button type="submit" loading={state.loading}>
              <Send size={16} /> Send Message to Dr. Seema
            </Button>
          </form>

          <aside className="summary" style={{ position: 'static' }}>
            <h3 style={{ marginTop: 0 }}>Consultancy Office</h3>
            <p style={{ color: 'var(--muted)', fontSize: '0.95rem', lineHeight: 1.6 }}>
              Dr. Seema's clinical administration is available Monday to Saturday to assist with scheduling, inquiries, and follow-ups.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1.25rem', fontSize: '0.92rem' }}>
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
                <MapPin size={18} style={{ color: 'var(--teal-strong)', flexShrink: 0, marginTop: '2px' }} />
                <a href={settings.clinicMapUrl || '#'} target="_blank" rel="noopener noreferrer">{settings.clinicAddress}</a>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <Phone size={18} style={{ color: 'var(--teal-strong)', flexShrink: 0 }} />
                <a href={`tel:${(settings.supportPhone || '').replace(/[^+\d]/g, '')}`}>{settings.supportPhone}</a>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <Mail size={18} style={{ color: 'var(--teal-strong)', flexShrink: 0 }} />
                <a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <Clock size={18} style={{ color: 'var(--teal-strong)', flexShrink: 0 }} />
                <span>{settings.openingHoursText}</span>
              </div>
            </div>
            <SocialLinks />
            {settings.mapEmbedUrl && (
              <iframe
                title="Clinic location map"
                src={settings.mapEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                style={{ width: '100%', height: 260, border: 0, borderRadius: 12, marginTop: '1.25rem' }}
              />
            )}
          </aside>
        </div>
      </div>
    </>
  );
}
