import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE = 'https://healingwithdrseema.vercel.app';
const BRAND = 'Healing With Seema';

// Per-page SEO: unique title + description for every public page (the site
// previously showed one identical title everywhere), canonical URLs, and
// noindex for private/auth/booking-flow pages so Google never lists them.
const PAGES = {
  '/': {
    title: 'Dr. Seema Ahmed | Clinical Psychologist in Islamabad — Online & In-Clinic Therapy',
    description: 'Book a confidential consultation with Dr. Seema Ahmed, Consultant Clinical Psychologist (Ph.D., UK) in F-8 Markaz, Islamabad. Therapy for anxiety, depression, trauma and stress.',
  },
  '/about': {
    title: 'About Dr. Seema Ahmed | Consultant Clinical Psychologist (Ph.D., UK)',
    description: 'Meet Dr. Seema Ahmed — 20+ years of clinical psychology, NHS practice and trauma-informed care in Islamabad and online across Pakistan.',
  },
  '/services': {
    title: 'Therapy Services in Islamabad | Anxiety, Depression, Trauma — Dr. Seema',
    description: 'Evidence-based psychological services: CBT, ACT, trauma therapy, anxiety and depression treatment, relationship and executive counselling.',
  },
  '/book': {
    title: 'Book a Consultation | Dr. Seema Ahmed, Islamabad',
    description: 'Choose an open slot and book your confidential online video or in-clinic consultation with Dr. Seema Ahmed in F-8 Markaz, Islamabad.',
  },
  '/therapists': {
    title: 'Our Consultants | Healing With Seema, Islamabad',
    description: 'Meet the consultants at Healing With Seema and book a confidential psychological consultation online or in-clinic.',
  },
  '/contact': {
    title: 'Contact the Clinic | Healing With Seema, F-8 Markaz Islamabad',
    description: 'Contact Dr. Seema Ahmed\'s clinic in F-8 Markaz, Islamabad for booking questions, feedback and consultation requests.',
  },
  '/faq': {
    title: 'FAQs | Booking, Fees, Confidentiality — Healing With Seema',
    description: 'Answers about consultation fees, session length, confidentiality, online sessions, cancellation and refunds.',
  },
  '/privacy': {
    title: 'Confidentiality & Privacy Policy | Healing With Seema',
    description: 'How patient information is collected, protected and kept strictly confidential at Dr. Seema\'s clinic.',
  },
  '/terms': {
    title: 'Terms of Psychological Consultancy | Healing With Seema',
    description: 'Session terms, code of conduct and consultancy conditions for patients of Dr. Seema Ahmed.',
  },
  '/refund-policy': {
    title: 'Rescheduling, Cancellation & Refund Policy | Healing With Seema',
    description: 'How to reschedule or cancel your appointment and how refunds are calculated by notice period.',
  },
};

const PRIVATE_PREFIXES = [
  '/admin', '/dashboard', '/therapist/', '/checkout', '/payment-result',
  '/appointment-slip', '/ticket', '/login', '/register',
  '/forgot-password', '/reset-password', '/contact-success', '/feedback-success',
];

function setMeta(selector, attr, value) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    const [, name] = selector.match(/\[(?:name|property)="([^"]+)"\]/) || [];
    if (selector.includes('property=')) el.setAttribute('property', name);
    else el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

export default function SeoManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    const isPrivate = PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`) || pathname.startsWith(p));
    const page = PAGES[pathname]
      || (pathname.startsWith('/therapists/')
        ? { title: `Consultant Profile | ${BRAND}`, description: 'View this consultant\'s profile, fees and open appointment slots.' }
        : { title: `${BRAND} | Dr. Seema Ahmed, Clinical Psychologist`, description: PAGES['/'].description });

    document.title = page.title;
    setMeta('meta[name="description"]', 'content', page.description);
    setMeta('meta[name="robots"]', 'content', isPrivate ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
    setMeta('meta[property="og:title"]', 'content', page.title);
    setMeta('meta[property="og:description"]', 'content', page.description);
    setMeta('meta[property="og:url"]', 'content', `${SITE}${pathname}`);
    setMeta('meta[name="twitter:title"]', 'content', page.title);
    setMeta('meta[name="twitter:description"]', 'content', page.description);

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', `${SITE}${pathname === '/' ? '/' : pathname}`);
  }, [pathname]);

  return null;
}
