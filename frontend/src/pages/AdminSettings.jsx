import { useEffect, useState } from 'react';
import { adminService } from '../services/adminService.js';
import { useToast } from '../context/UIContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { SERVICES as DEFAULT_SERVICES } from '../components/home/ServiceCards.jsx';
import { FAQS as DEFAULT_FAQS } from '../components/home/FAQ.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import { SlidersHorizontal, CreditCard, Building2, Mail, Plus, Trash2, Send, Save } from 'lucide-react';

export default function AdminSettings() {
  const toast = useToast();
  const { reloadSettings } = useSettings();
  const [tab, setTab] = useState('pricing'); // 'pricing' | 'payments' | 'clinic' | 'email'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [testTo, setTestTo] = useState('');
  const [testingEmail, setTestingEmail] = useState(false);

  useEffect(() => {
    let alive = true;
    adminService.getSettings()
      .then((res) => {
        if (!alive) return;
        const s = res.settings || {};
        setForm({
          // Pricing, modes & rules
          currency: s.currency || 'PKR',
          onlineFee: s.onlineFee ?? 10000,
          clinicFee: s.clinicFee ?? 10000,
          sessionDurationMinutes: s.sessionDurationMinutes ?? 40,
          onlineEnabled: s.onlineEnabled ?? true,
          clinicEnabled: s.clinicEnabled ?? true,
          onlineLabel: s.onlineLabel || 'Online Video Call',
          clinicLabel: s.clinicLabel || 'In-Clinic Visit',
          onlineDescription: s.onlineDescription || '',
          clinicDescription: s.clinicDescription || '',
          reservationHoldMinutes: s.reservationHoldMinutes ?? 10,
          minAdvanceBookingMinutes: s.minAdvanceBookingMinutes ?? 30,
          cancel24hDeductionPercent: s.cancel24hDeductionPercent ?? 10,
          cancel12to24hDeductionPercent: s.cancel12to24hDeductionPercent ?? 30,
          cancelUnder12hDeductionPercent: s.cancelUnder12hDeductionPercent ?? 50,

          // Payment accounts
          easypaisaTitle: s.easypaisaTitle || '',
          easypaisaNumber: s.easypaisaNumber || '',
          jazzcashTitle: s.jazzcashTitle || '',
          jazzcashNumber: s.jazzcashNumber || '',
          raastTitle: s.raastTitle || '',
          raastIban: s.raastIban || '',
          raastBankName: s.raastBankName || '',
          adminWhatsapp: s.adminWhatsapp || '',

          // Clinic & Content
          clinicName: s.clinicName || 'Healing With Seema',
          consultantName: s.consultantName || 'Dr. Seema Ahmed',
          consultantTitle: s.consultantTitle || '',
          clinicAddress: s.clinicAddress || '',
          clinicMapUrl: s.clinicMapUrl || '',
          supportEmail: s.supportEmail || '',
          supportPhone: s.supportPhone || '',
          heroTitle: s.heroTitle || '',
          heroSubtitle: s.heroSubtitle || '',
          services: s.services || [],
          faqs: s.faqs || [],

          // Email / SMTP
          smtpHost: s.smtpHost || '',
          smtpPort: s.smtpPort || 587,
          smtpUser: s.smtpUser || '',
          smtpPass: '',
          smtpFrom: s.smtpFrom || '',
          notifyAdminEmail: s.notifyAdminEmail || '',
          sendAdminBookingCopy: Boolean(s.sendAdminBookingCopy),
          hasSmtpPass: Boolean(s.hasSmtpPass),
          envSmtpConfigured: Boolean(s.envSmtpConfigured),
          envSmtpHost: s.envSmtpHost || '',
          envSmtpUser: s.envSmtpUser || '',
        });
      })
      .catch((err) => { if (alive) setError(err.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  if (loading) return <Loader />;
  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (!form) return null;

  const set = (k) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [k]: val }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        currency: form.currency,
        onlineFee: Number(form.onlineFee),
        clinicFee: Number(form.clinicFee),
        sessionDurationMinutes: Number(form.sessionDurationMinutes),
        onlineEnabled: Boolean(form.onlineEnabled),
        clinicEnabled: Boolean(form.clinicEnabled),
        onlineLabel: form.onlineLabel,
        clinicLabel: form.clinicLabel,
        onlineDescription: form.onlineDescription,
        clinicDescription: form.clinicDescription,
        reservationHoldMinutes: Number(form.reservationHoldMinutes),
        minAdvanceBookingMinutes: Number(form.minAdvanceBookingMinutes),
        cancel24hDeductionPercent: Number(form.cancel24hDeductionPercent),
        cancel12to24hDeductionPercent: Number(form.cancel12to24hDeductionPercent),
        cancelUnder12hDeductionPercent: Number(form.cancelUnder12hDeductionPercent),

        easypaisaTitle: form.easypaisaTitle,
        easypaisaNumber: form.easypaisaNumber,
        jazzcashTitle: form.jazzcashTitle,
        jazzcashNumber: form.jazzcashNumber,
        raastTitle: form.raastTitle,
        raastIban: form.raastIban,
        raastBankName: form.raastBankName,
        adminWhatsapp: form.adminWhatsapp,

        clinicName: form.clinicName,
        consultantName: form.consultantName,
        consultantTitle: form.consultantTitle,
        clinicAddress: form.clinicAddress,
        clinicMapUrl: form.clinicMapUrl,
        supportEmail: form.supportEmail,
        supportPhone: form.supportPhone,
        heroTitle: form.heroTitle,
        heroSubtitle: form.heroSubtitle,
        services: form.services.filter((s) => s.title.trim() && s.text.trim()),
        faqs: form.faqs.filter((f) => f.question.trim() && f.answer.trim()),

        smtpHost: form.smtpHost,
        smtpPort: Number(form.smtpPort) || 587,
        smtpUser: form.smtpUser,
        ...(form.smtpPass ? { smtpPass: form.smtpPass } : {}),
        smtpFrom: form.smtpFrom,
        notifyAdminEmail: form.notifyAdminEmail,
        sendAdminBookingCopy: Boolean(form.sendAdminBookingCopy),
      };

      const res = await adminService.updateSettings(payload);
      if (res?.settings) {
        setForm((prev) => ({ ...prev, smtpPass: '', hasSmtpPass: Boolean(res.settings.hasSmtpPass) }));
      }
      await reloadSettings();
      toast.success('All clinic settings saved and applied across the website!');
    } catch (err) {
      toast.error(err.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestEmail = async () => {
    if (!testTo.trim()) return toast.error('Enter an email address to send the test message to.');
    setTestingEmail(true);
    try {
      const res = await adminService.testEmail(testTo.trim());
      toast.success(res.message || 'Test email sent!');
    } catch (err) {
      toast.error(err.message || 'Test email failed.');
    } finally {
      setTestingEmail(false);
    }
  };

  return (
    <>
      <h1>Clinic Control Center (A-to-Z Settings)</h1>
      <p style={{ color: 'var(--muted)', marginBottom: '1.25rem' }}>
        Update fees, session durations, consultation modes, payment accounts, website content, and email delivery without any code changes.
      </p>

      <div className="admin-tabs" role="tablist">
        <button type="button" className="chip" aria-pressed={tab === 'pricing'} onClick={() => setTab('pricing')}>
          <SlidersHorizontal size={15} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
          Pricing, Duration &amp; Rules
        </button>
        <button type="button" className="chip" aria-pressed={tab === 'payments'} onClick={() => setTab('payments')}>
          <CreditCard size={15} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
          Payment Accounts &amp; WhatsApp
        </button>
        <button type="button" className="chip" aria-pressed={tab === 'clinic'} onClick={() => setTab('clinic')}>
          <Building2 size={15} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
          Clinic Info, Services &amp; FAQs
        </button>
        <button type="button" className="chip" aria-pressed={tab === 'email'} onClick={() => setTab('email')}>
          <Mail size={15} style={{ marginRight: 6, verticalAlign: 'text-bottom' }} />
          Email &amp; SMTP Delivery
        </button>
      </div>

      <form className="form-card" onSubmit={handleSave}>
        {tab === 'pricing' && (
          <>
            <h2 style={{ marginTop: 0 }}>Consultation Pricing, Duration &amp; Modes</h2>
            <div className="grid-2">
              <Input label="Currency Code" value={form.currency} onChange={set('currency')} placeholder="PKR" required />
              <Input label="Default Session Duration (Minutes)" type="number" min={15} max={240} value={form.sessionDurationMinutes} onChange={set('sessionDurationMinutes')} required />
              <Input label="Online Consultation Fee" type="number" min={0} value={form.onlineFee} onChange={set('onlineFee')} required />
              <Input label="In-Clinic Consultation Fee" type="number" min={0} value={form.clinicFee} onChange={set('clinicFee')} required />
            </div>

            <div className="grid-2" style={{ marginTop: '0.5rem' }}>
              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--r-sm)', border: '1px solid var(--line)', marginBottom: '1rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, marginBottom: '0.75rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.onlineEnabled} onChange={set('onlineEnabled')} />
                  Enable Online Video Consultations
                </label>
                <Input label="Online Mode Title" value={form.onlineLabel} onChange={set('onlineLabel')} />
                <Input label="Online Mode Description" as="textarea" value={form.onlineDescription} onChange={set('onlineDescription')} />
              </div>

              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--r-sm)', border: '1px solid var(--line)', marginBottom: '1rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, marginBottom: '0.75rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.clinicEnabled} onChange={set('clinicEnabled')} />
                  Enable In-Clinic Visits
                </label>
                <Input label="In-Clinic Mode Title" value={form.clinicLabel} onChange={set('clinicLabel')} />
                <Input label="In-Clinic Mode Description" as="textarea" value={form.clinicDescription} onChange={set('clinicDescription')} />
              </div>
            </div>

            <h3>Booking Windows &amp; Cancellation Policy</h3>
            <div className="grid-2">
              <Input label="Slot Hold Duration During Checkout (Minutes)" type="number" min={5} max={60} value={form.reservationHoldMinutes} onChange={set('reservationHoldMinutes')} />
              <Input label="Minimum Advance Booking Notice (Minutes)" type="number" min={0} max={1440} value={form.minAdvanceBookingMinutes} onChange={set('minAdvanceBookingMinutes')} />
            </div>
            <div className="grid-2">
              <Input label="Cancel 24+ Hours Prior: Deduction %" type="number" min={0} max={100} value={form.cancel24hDeductionPercent} onChange={set('cancel24hDeductionPercent')} />
              <Input label="Cancel 12–24 Hours Prior: Deduction %" type="number" min={0} max={100} value={form.cancel12to24hDeductionPercent} onChange={set('cancel12to24hDeductionPercent')} />
              <Input label="Cancel Under 12 Hours: Deduction %" type="number" min={0} max={100} value={form.cancelUnder12hDeductionPercent} onChange={set('cancelUnder12hDeductionPercent')} />
            </div>
          </>
        )}

        {tab === 'payments' && (
          <>
            <h2 style={{ marginTop: 0 }}>Checkout Payment Accounts &amp; WhatsApp</h2>
            <p className="hint" style={{ marginBottom: '1rem' }}>
              These account numbers and titles are displayed live to patients on the Checkout page.
            </p>
            <div className="grid-2">
              <Input label="EasyPaisa Account Title" value={form.easypaisaTitle} onChange={set('easypaisaTitle')} />
              <Input label="EasyPaisa Mobile Number" value={form.easypaisaNumber} onChange={set('easypaisaNumber')} />
              <Input label="JazzCash Account Title" value={form.jazzcashTitle} onChange={set('jazzcashTitle')} />
              <Input label="JazzCash Mobile Number" value={form.jazzcashNumber} onChange={set('jazzcashNumber')} />
              <Input label="Bank / Raast Account Title" value={form.raastTitle} onChange={set('raastTitle')} />
              <Input label="Bank / Raast IBAN" value={form.raastIban} onChange={set('raastIban')} />
              <Input label="Bank Name" value={form.raastBankName} onChange={set('raastBankName')} />
              <Input label="Admin WhatsApp (digits with country code, e.g. 923408013664)" value={form.adminWhatsapp} onChange={set('adminWhatsapp')} />
            </div>
          </>
        )}

        {tab === 'clinic' && (
          <>
            <h2 style={{ marginTop: 0 }}>Clinic Branding, Homepage &amp; Content</h2>
            <div className="grid-2">
              <Input label="Clinic / Brand Name" value={form.clinicName} onChange={set('clinicName')} />
              <Input label="Lead Consultant Name" value={form.consultantName} onChange={set('consultantName')} />
              <Input label="Consultant Credentials / Subtitle" value={form.consultantTitle} onChange={set('consultantTitle')} />
              <Input label="Support Phone" value={form.supportPhone} onChange={set('supportPhone')} />
              <Input label="Support Email" type="email" value={form.supportEmail} onChange={set('supportEmail')} />
              <Input label="Google Maps URL" type="url" value={form.clinicMapUrl} onChange={set('clinicMapUrl')} />
            </div>
            <Input label="Full Clinic Address" value={form.clinicAddress} onChange={set('clinicAddress')} />
            <Input label="Homepage Hero Headline" value={form.heroTitle} onChange={set('heroTitle')} />
            <Input label="Homepage Hero Subtitle" as="textarea" value={form.heroSubtitle} onChange={set('heroSubtitle')} />

            <hr style={{ border: 'none', borderTop: '1px solid var(--line)', margin: '1.5rem 0' }} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3 style={{ margin: 0 }}>Clinical Services Cards</h3>
              <div className="btn-row">
                {!form.services.length && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => setForm((p) => ({ ...p, services: DEFAULT_SERVICES }))}>
                    Load Default Services
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setForm((p) => ({ ...p, services: [...p.services, { title: '', text: '', icon: 'Brain' }] }))}
                >
                  <Plus size={14} /> Add Service
                </Button>
              </div>
            </div>
            {form.services.length === 0 && <p className="hint" style={{ marginBottom: '1rem' }}>Using built-in default services. Click "Load Default Services" or "Add Service" to customize.</p>}
            {form.services.map((svc, idx) => (
              <div key={idx} style={{ background: '#f8fafc', padding: '0.9rem', borderRadius: 'var(--r-sm)', border: '1px solid var(--line)', marginBottom: '0.75rem' }}>
                <div className="grid-2">
                  <Input
                    label="Service Title"
                    value={svc.title}
                    onChange={(e) => {
                      const next = [...form.services];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setForm({ ...form, services: next });
                    }}
                  />
                  <Input
                    label="Icon"
                    as="select"
                    value={svc.icon || 'Brain'}
                    onChange={(e) => {
                      const next = [...form.services];
                      next[idx] = { ...next[idx], icon: e.target.value };
                      setForm({ ...form, services: next });
                    }}
                  >
                    {['Brain', 'ShieldAlert', 'HeartHandshake', 'Sprout', 'Activity', 'Briefcase', 'Heart', 'Sparkles'].map((ic) => (
                      <option key={ic} value={ic}>{ic}</option>
                    ))}
                  </Input>
                </div>
                <Input
                  label="Description"
                  value={svc.text}
                  onChange={(e) => {
                    const next = [...form.services];
                    next[idx] = { ...next[idx], text: e.target.value };
                    setForm({ ...form, services: next });
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setForm((p) => ({ ...p, services: p.services.filter((_, i) => i !== idx) }))}
                >
                  <Trash2 size={14} color="var(--danger)" /> Remove Service
                </Button>
              </div>
            ))}

            <hr style={{ border: 'none', borderTop: '1px solid var(--line)', margin: '1.5rem 0' }} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3 style={{ margin: 0 }}>Frequently Asked Questions (FAQs)</h3>
              <div className="btn-row">
                {!form.faqs.length && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => setForm((p) => ({ ...p, faqs: DEFAULT_FAQS }))}>
                    Load Default FAQs
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setForm((p) => ({ ...p, faqs: [...p.faqs, { question: '', answer: '' }] }))}
                >
                  <Plus size={14} /> Add FAQ
                </Button>
              </div>
            </div>
            {form.faqs.length === 0 && <p className="hint" style={{ marginBottom: '1rem' }}>Using built-in default FAQs. Click "Load Default FAQs" or "Add FAQ" to customize.</p>}
            {form.faqs.map((faq, idx) => (
              <div key={idx} style={{ background: '#f8fafc', padding: '0.9rem', borderRadius: 'var(--r-sm)', border: '1px solid var(--line)', marginBottom: '0.75rem' }}>
                <Input
                  label="Question"
                  value={faq.question}
                  onChange={(e) => {
                    const next = [...form.faqs];
                    next[idx] = { ...next[idx], question: e.target.value };
                    setForm({ ...form, faqs: next });
                  }}
                />
                <Input
                  label="Answer"
                  as="textarea"
                  value={faq.answer}
                  onChange={(e) => {
                    const next = [...form.faqs];
                    next[idx] = { ...next[idx], answer: e.target.value };
                    setForm({ ...form, faqs: next });
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setForm((p) => ({ ...p, faqs: p.faqs.filter((_, i) => i !== idx) }))}
                >
                  <Trash2 size={14} color="var(--danger)" /> Remove FAQ
                </Button>
              </div>
            ))}
          </>
        )}

        {tab === 'email' && (
          <>
            <h2 style={{ marginTop: 0 }}>Email / SMTP Configuration &amp; Delivery Test</h2>
            <div style={{ background: 'var(--aqua)', padding: '0.9rem 1rem', borderRadius: 'var(--r-sm)', marginBottom: '1.25rem', fontSize: '0.9rem' }}>
              <strong>Server Environment SMTP:</strong>{' '}
              {form.envSmtpConfigured
                ? `Configured (${form.envSmtpHost} as ${form.envSmtpUser})`
                : 'Not set in environment variables — configure below to enable emails.'}
              <br />
              <span style={{ color: 'var(--muted)', fontSize: '0.84rem' }}>
                Leave SMTP fields below empty to use server environment defaults, or fill them in to override directly from Admin.
              </span>
            </div>

            <div className="grid-2">
              <Input label="SMTP Host Override" value={form.smtpHost} onChange={set('smtpHost')} placeholder="smtp.gmail.com" />
              <Input label="SMTP Port" type="number" value={form.smtpPort} onChange={set('smtpPort')} placeholder="587" />
              <Input label="SMTP Username / Email" value={form.smtpUser} onChange={set('smtpUser')} placeholder="clinic@gmail.com" />
              <Input
                label={form.hasSmtpPass ? 'SMTP App Password (saved — enter only to replace)' : 'SMTP App Password'}
                type="password"
                value={form.smtpPass}
                onChange={set('smtpPass')}
                placeholder={form.hasSmtpPass ? '••••••••••••' : '16-char Gmail App Password'}
              />
              <Input label="From Display Header" value={form.smtpFrom} onChange={set('smtpFrom')} placeholder="Healing With Seema <clinic@gmail.com>" />
              <Input label="Admin Notification Copy Email" type="email" value={form.notifyAdminEmail} onChange={set('notifyAdminEmail')} placeholder="admin@example.com" />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', fontWeight: 600, cursor: 'pointer' }}>
              <input type="checkbox" checked={form.sendAdminBookingCopy} onChange={set('sendAdminBookingCopy')} />
              Send admin a copy of every confirmed booking email
            </label>

            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--r-sm)', border: '1px solid var(--line)', marginBottom: '1.25rem' }}>
              <h3 style={{ marginTop: 0, fontSize: '1rem' }}>Send Test Email</h3>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <Input label="Recipient Email" type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="your-email@gmail.com" />
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <Button type="button" variant="secondary" loading={testingEmail} onClick={handleTestEmail}>
                    <Send size={15} /> Send Test Email
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem', borderTop: '1px solid var(--line)', paddingTop: '1.25rem' }}>
          <Button type="submit" loading={saving}>
            <Save size={16} /> Save All Settings
          </Button>
        </div>
      </form>
    </>
  );
}
