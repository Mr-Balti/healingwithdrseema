import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api.js';

const DEFAULT_SETTINGS = {
  easypaisaNumber: '0340-8013664',
  easypaisaTitle: 'Muhammad Rizwan',
  jazzcashNumber: '0340-8013664',
  jazzcashTitle: 'Muhammad Rizwan',
  raastIban: 'PK36MEZN0001234567890123',
  raastTitle: 'Muhammad Rizwan',
  raastBankName: 'Meezan Bank (Islamabad)',
  adminWhatsapp: '923408013664',
  clinicName: 'Healing With Seema',
  consultantName: 'Dr. Seema Ahmed',
  consultantTitle: 'Consultant Clinical Psychologist | Ph.D. (UK)',
  clinicAddress: 'Dr. Seema Ahmed Psychological Consultancy Clinic, Suite 402, Executive Healthcare Plaza, F-8 Markaz, Islamabad',
  clinicMapUrl: 'https://maps.google.com/?q=F-8+Markaz+Islamabad',
  supportEmail: 'support@healingwithseema.com',
  supportPhone: '+92 340 8013664',
  heroTitle: 'Restore Emotional Balance & Inner Calm.',
  heroSubtitle:
    'Exclusive, evidence-based psychological consultancy tailored for discerning clientele. Schedule strictly confidential private sessions online via secure video call or visit our private clinic in F-8 Markaz, Islamabad.',
  currency: 'PKR',
  onlineFee: 10000,
  clinicFee: 10000,
  sessionDurationMinutes: 40,
  onlineEnabled: true,
  clinicEnabled: true,
  onlineLabel: 'Online Video Call',
  clinicLabel: 'In-Clinic Visit',
  onlineDescription: 'Private encrypted Google Meet consultation from anywhere in Pakistan or abroad.',
  clinicDescription: 'Exclusive in-person visit at our peaceful clinic in F-8 Markaz, Islamabad.',
  reservationHoldMinutes: 10,
  minAdvanceBookingMinutes: 30,
  cancel24hDeductionPercent: 10,
  cancel12to24hDeductionPercent: 30,
  cancelUnder12hDeductionPercent: 50,
  services: [],
  faqs: [],
  announcementEnabled: false,
  announcementText: 'Weekend clinic: Saturday & Sunday, 11 AM – 8 PM. Friday 2 – 5 PM.',
  heroBadgeText: '100% Confidential · Evidence-Based Care',
  heroPrimaryButtonText: 'Book Consultation',
  heroSecondaryButtonText: 'About Dr. Seema',
  navBookButtonText: 'Book Consultation',
  trackButtonText: 'Track Status',
  footerCtaText: 'Ready to begin your healing journey?',
  footerAboutText: 'Strictly confidential psychological consultancy. Evidence-based private sessions — online or in-clinic.',
  footerCopyrightText: '',
  aboutTitle: 'About Dr. Seema Ahmed',
  aboutBody: '',
  servicesTitle: 'Clinical Services',
  servicesSubtitle: '',
  contactTitle: 'Contact & Feedback',
  bookingTitle: 'Book Your Consultation',
  primaryColor: '#16232e',
  accentColor: '#b4925a',
  facebookUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  linkedinUrl: '',
  tiktokUrl: '',
  xUrl: '',
  googleBusinessUrl: '',
  openingHoursText: 'Mon–Sat 10:00 AM – 8:00 PM',
  mapEmbedUrl: '',
  logoUrl: '',
  heroImageUrl: '',
  profileImageUrl: '',
  backgroundImageUrl: '',
};

const SettingsContext = createContext({ settings: DEFAULT_SETTINGS, reloadSettings: async () => {} });

const OLD_THEMES = [['#0f7a85', '#177e89'], ['#55468c', '#7c6bb5']];

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => {
    try {
      const cached = JSON.parse(localStorage.getItem('hws-settings') || 'null');
      if (!cached) return DEFAULT_SETTINGS;
      const merged = { ...DEFAULT_SETTINGS, ...cached };
      if (OLD_THEMES.some(([p]) => (merged.primaryColor || '').toLowerCase() === p)) merged.primaryColor = DEFAULT_SETTINGS.primaryColor;
      if (OLD_THEMES.some(([, a]) => (merged.accentColor || '').toLowerCase() === a)) merged.accentColor = DEFAULT_SETTINGS.accentColor;
      return merged;
    } catch { return DEFAULT_SETTINGS; }
  });

  const reloadSettings = useCallback(async () => {
    try {
      const res = await api('/settings');
      if (res?.settings) {
        const fresh = { ...res.settings };
        if (OLD_THEMES.some(([p]) => (fresh.primaryColor || '').toLowerCase() === p)) fresh.primaryColor = DEFAULT_SETTINGS.primaryColor;
        if (OLD_THEMES.some(([, a]) => (fresh.accentColor || '').toLowerCase() === a)) fresh.accentColor = DEFAULT_SETTINGS.accentColor;
        setSettings((prev) => {
          const merged = { ...prev, ...fresh };
          try { localStorage.setItem('hws-settings', JSON.stringify(merged)); } catch { /* private mode */ }
          return merged;
        });
      }
    } catch {
      // Keep safe defaults if offline
    }
  }, []);

  useEffect(() => {
    reloadSettings();
  }, [reloadSettings]);

  // Admin theme colours drive the whole site via CSS variables.
  useEffect(() => {
    const root = document.documentElement.style;
    if (/^#[0-9a-f]{6}$/i.test(settings.primaryColor || '')) root.setProperty('--teal-strong', settings.primaryColor);
    if (/^#[0-9a-f]{6}$/i.test(settings.accentColor || '')) root.setProperty('--teal', settings.accentColor);
  }, [settings.primaryColor, settings.accentColor]);

  return (
    <SettingsContext.Provider value={{ settings, reloadSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
