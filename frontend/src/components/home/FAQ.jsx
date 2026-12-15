import { useEffect } from 'react';
import { useSettings } from '../../context/SettingsContext.jsx';

export const FAQS = [
  {
    question: 'How do I book a consultation with Dr. Seema?',
    answer: 'Choose your preferred mode (Online Video Call or In-Clinic visit), select an open date and time from the dropdowns, enter your contact details, and upload your payment slip. You can book as a registered patient or directly as a guest.',
  },
  {
    question: 'How does the slot hold work?',
    answer: 'When you select an open slot, our system generates an exclusive reservation token (`HLD-...`) that locks the slot so no one else can book it while you transfer and upload your receipt.',
  },
  {
    question: 'How do email and WhatsApp confirmations work?',
    answer: 'As soon as your payment is verified by the clinic administration, your official Appointment Slip and confirmation email (with your meeting link or clinic map directions) are sent automatically.',
  },
  {
    question: 'What payment methods are supported?',
    answer: 'We accept EasyPaisa, JazzCash, and Raast / Bank Instant Transfers directly on the checkout page.',
  },
  {
    question: 'What is the cancellation and late arrival policy?',
    answer: 'Cancellations 24+ hours prior qualify for a 90% refund (10% fee); 12–24 hours prior receive 70%; within 12 hours receive 50%. For clinic sessions, please arrive 10 minutes early.',
  },
  {
    question: 'Are sessions confidential?',
    answer: 'Yes. All consultations and records are conducted under strict clinical and psychological confidentiality.',
  },
];

export default function FAQ() {
  const { settings } = useSettings();
  const list = settings.faqs?.length ? settings.faqs : FAQS;

  // FAQ structured data so Google can show rich FAQ results.
  useEffect(() => {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.faqSchema = 'true';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: list.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    });
    document.head.appendChild(script);
    return () => script.remove();
  }, [list]);

  return (
    <section className="section section-white" aria-labelledby="faq-title">
      <div className="container prose">
        <h2 id="faq-title">Frequently asked questions</h2>
        <div className="faq">
          {list.map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
