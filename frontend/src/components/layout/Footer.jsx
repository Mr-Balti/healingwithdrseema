import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin, Clock, Shield, Heart, ExternalLink, ChevronRight } from 'lucide-react';
import { Logo } from './Navbar.jsx';
import { useSettings } from '../../context/SettingsContext.jsx';
import SocialLinks from '../SocialLinks.jsx';

const FooterLink = ({ to, children }) => (
  <li>
    <Link
      to={to}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        color: 'rgba(255,255,255,0.72)',
        textDecoration: 'none',
        fontSize: '0.9rem',
        padding: '0.22rem 0',
        transition: 'color 0.2s, gap 0.2s',
        fontWeight: 400,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.color = '#fff';
        e.currentTarget.style.gap = '0.55rem';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.color = 'rgba(255,255,255,0.72)';
        e.currentTarget.style.gap = '0.35rem';
      }}
    >
      <ChevronRight size={13} style={{ opacity: 0.5, flexShrink: 0 }} />
      {children}
    </Link>
  </li>
);

export default function Footer() {
  const year = new Date().getFullYear();
  const { settings } = useSettings();

  return (
    <footer style={{
      background: 'linear-gradient(160deg, #121B22 0%, #121B22 50%, #16232E 100%)',
      color: '#fff',
      marginTop: 'auto',
    }}>
      {/* Top CTA Strip */}
      <div style={{
        background: 'linear-gradient(90deg, #16232E, #223544)',
        padding: '1.1rem 0',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
      }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 600, fontSize: '0.95rem' }}>
            <Heart size={18} fill="rgba(255,255,255,0.3)" color="#fff" />
            <span>{settings.footerCtaText || 'Ready to begin your healing journey?'}</span>
          </div>
          <Link
            to="/book"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: '#fff',
              color: 'var(--teal-dark)',
              fontWeight: 700,
              fontSize: '0.88rem',
              padding: '0.5rem 1.2rem',
              borderRadius: '999px',
              textDecoration: 'none',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              transition: 'transform 0.15s, box-shadow 0.15s',
              letterSpacing: '0.01em',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 14px rgba(0,0,0,0.2)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)'; }}
          >
            {settings.navBookButtonText || 'Book Consultation'} →
          </Link>
        </div>
      </div>

      {/* Main Footer Body */}
      <div className="container" style={{ paddingTop: '3.5rem', paddingBottom: '2.5rem' }}>
        <div className="footer-grid" style={{ marginBottom: '3rem' }}>

          {/* Column 1 — Brand */}
          <div>
            {/* Logo on dark background */}
            <div style={{ marginBottom: '1rem' }}>
              <Link to="/" aria-label="Dr. Seema home" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.75rem', textDecoration: 'none' }}>
                <span style={{
                  width: 58, height: 58, borderRadius: '50%', overflow: 'hidden', flexShrink: 0,
                  display: 'grid', placeItems: 'center', background: '#F8F6F1',
                  border: '1px solid rgba(180,146,90,0.65)',
                  boxShadow: '0 0 0 4px rgba(180,146,90,0.14), 0 10px 24px rgba(0,0,0,0.28)',
                }}>
                  <img
                    src={settings.logoUrl || '/images/logo.webp'}
                    alt="Dr. Seema Logo"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(1.12)' }}
                    onError={(e) => { e.target.style.display = 'none'; }}
                  />
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
                  <span style={{ fontFamily: 'var(--font-head)', fontWeight: 600, fontSize: '1.3rem', color: '#F8F6F1', letterSpacing: '-0.01em', whiteSpace: 'nowrap' }}>Healing With Seema</span>
                  <span style={{ fontSize: '0.66rem', fontWeight: 600, color: '#B4925A', letterSpacing: '0.16em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Psychological Consultancy</span>
                </div>
              </Link>
            </div>

            <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: '0.9rem', lineHeight: 1.7, marginBottom: '1.25rem', maxWidth: 290 }}>
              {settings.footerAboutText}
            </p>
            <SocialLinks dark />

            {/* Trust Badges */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {['Ph.D. (UK)', '100% Confidential', '20+ Years'].map((badge) => (
                <span key={badge} style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  background: 'rgba(180,146,90,0.10)',
                  border: '1px solid rgba(180,146,90,0.35)',
                  color: '#E8E4DC',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  padding: '0.25rem 0.6rem',
                  borderRadius: '999px',
                  letterSpacing: '0.02em',
                }}>
                  <Shield size={11} />
                  {badge}
                </span>
              ))}
            </div>
          </div>

          {/* Column 2 — Quick Links */}
          <div>
            <h3 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '1rem', margin: '0 0 1rem' }}>
              Quick Links
            </h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
              <FooterLink to="/book">{settings.navBookButtonText || 'Book Consultation'}</FooterLink>
              <FooterLink to="/about">About Dr. Seema</FooterLink>
              <FooterLink to="/services">Clinical Services</FooterLink>
              <FooterLink to="/contact">Contact &amp; Feedback</FooterLink>
              <FooterLink to="/faq">FAQ</FooterLink>
              <FooterLink to="/login">Patient Login</FooterLink>
            </ul>
          </div>

          {/* Column 3 — Policies */}
          <div>
            <h3 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.1em', margin: '0 0 1rem' }}>
              Policies
            </h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
              <FooterLink to="/privacy">Confidentiality &amp; Privacy</FooterLink>
              <FooterLink to="/terms">Session Terms &amp; Ethics</FooterLink>
              <FooterLink to="/refund-policy">Rescheduling &amp; Refunds</FooterLink>
            </ul>
          </div>

          {/* Column 4 — Contact */}
          <div>
            <h3 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.1em', margin: '0 0 1rem' }}>
              Clinic &amp; Helpline
            </h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <li style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
                <MapPin size={15} style={{ color: 'var(--teal)', flexShrink: 0, marginTop: '2px' }} />
                <a href={settings.clinicMapUrl || '#'} target="_blank" rel="noopener noreferrer" style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.88rem', lineHeight: 1.55, textDecoration: 'none' }}>
                  {settings.clinicAddress}
                </a>
              </li>
              <li style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <Phone size={15} style={{ color: 'var(--teal)', flexShrink: 0 }} />
                <a href={`tel:${(settings.supportPhone || '').replace(/[^+\d]/g, '')}`} style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.88rem', textDecoration: 'none' }}>
                  {settings.supportPhone}
                </a>
              </li>
              <li style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <Mail size={15} style={{ color: 'var(--teal)', flexShrink: 0 }} />
                <a href={`mailto:${settings.supportEmail}`} style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.88rem', textDecoration: 'none' }}>
                  {settings.supportEmail}
                </a>
              </li>
              <li style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <Clock size={15} style={{ color: 'var(--teal)', flexShrink: 0 }} />
                <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.88rem' }}>
                  {settings.openingHoursText}
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Divider */}
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1.5rem' }}>
          {/* Emergency Notice */}
          <div style={{
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.09)',
            borderRadius: '8px',
            padding: '0.85rem 1.1rem',
            fontSize: '0.8rem',
            color: 'rgba(255,255,255,0.5)',
            lineHeight: 1.6,
            marginBottom: '1.5rem',
          }}>
            <strong style={{ color: 'rgba(255,255,255,0.7)' }}>⚠️ Important:</strong> Dr. Seema Psychological Consultancy is an outpatient mental health service and does not operate an emergency crisis line. If you or someone you know is in severe distress or acute crisis, please contact your nearest hospital emergency department or call national emergency services immediately.
          </div>

          {/* Bottom Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'rgba(255,255,255,0.38)' }}>
              {settings.footerCopyrightText || `© ${year} ${settings.clinicName || 'Healing With Seema'}. All rights reserved.`}
            </p>
            <div style={{ display: 'flex', gap: '1.25rem' }}>
              {[['Privacy', '/privacy'], ['Terms', '/terms'], ['Refunds', '/refund-policy']].map(([label, to]) => (
                <Link key={to} to={to} style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.38)', textDecoration: 'none', transition: 'color 0.15s' }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = 'rgba(255,255,255,0.7)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = 'rgba(255,255,255,0.38)'; }}
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
