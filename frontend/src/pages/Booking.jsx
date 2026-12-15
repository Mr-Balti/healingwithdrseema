import { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { therapistService } from '../services/therapistService.js';
import { appointmentService } from '../services/appointmentService.js';
import useAuth from '../hooks/useAuth.js';
import useAsync from '../hooks/useAsync.js';
import { useSettings } from '../context/SettingsContext.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Input from '../components/common/Input.jsx';
import SessionType from '../components/booking/SessionType.jsx';
import DateTimePicker from '../components/booking/DateTimePicker.jsx';
import BookingSummary from '../components/booking/BookingSummary.jsx';
import { ShieldCheck, UserCheck, MessageCircle, Phone, Lock, Sparkles, CheckCircle } from 'lucide-react';

export default function Booking() {
  const { therapistId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { settings } = useSettings();

  // Mode preselection if provided via query param
  const initialMode = searchParams.get('mode') || '';

  // Fetch consultant and availability
const { data, loading, error, reload } = useAsync(async () => {
  let tData;
  if (therapistId) {
    tData = await therapistService.get(therapistId);
  } else {
    tData = await therapistService.primary();
  }
  
  // Flexible extraction to catch consultant data regardless of wrapper key
  const t = tData?.consultant || tData?.therapist || tData?.data || tData;
  if (!t || !t._id) {
    throw new Error("Therapist profile data could not be loaded.");
  }
  
  const aData = await therapistService.availability(t._id);
  return [t, aData?.slots || []];
}, [therapistId]);

  const [sessionType, setSessionType] = useState(initialMode);
  const [slotId, setSlotId] = useState('');

  // Patient Info (auto-filled if logged in, otherwise guest inputs)
  const [patientInfo, setPatientInfo] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    whatsappNumber: user?.phone || '',
    isWhatsappSame: true,
    notes: '',
  });

  const [state, setState] = useState({ loading: false, error: '' });
  const [emailOtp, setEmailOtp] = useState('');
  const [otpState, setOtpState] = useState({ sending: false, sent: false, message: '' });

  const sendEmailCode = async () => {
    if (!patientInfo.email) return setState({ loading: false, error: 'Please enter your email address first, then tap Send code.' });
    setOtpState({ sending: true, sent: false, message: '' });
    try {
      const r = await appointmentService.sendGuestEmailOtp(patientInfo.email, patientInfo.name);
      setOtpState({ sending: false, sent: true, message: r.message || 'Code sent. Please check your inbox (and spam folder).' });
    } catch (err) {
      setOtpState({ sending: false, sent: false, message: err.message });
    }
  };

  useEffect(() => {
    if (user) {
      setPatientInfo((prev) => ({
        ...prev,
        name: prev.name || user.name || '',
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || '',
        whatsappNumber: prev.whatsappNumber || user.phone || '',
      }));
    }
  }, [user]);

  if (loading) return <div className="container" style={{ padding: '3rem 0' }}><Loader label="Loading Dr. Seema's calendar..." /></div>;
  if (error) return <div className="container page-body"><ErrorMessage>{error}</ErrorMessage></div>;

  const [therapist, slots] = data;
  const slot = slots.find((s) => s._id === slotId);

  const setField = (key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setPatientInfo((prev) => {
      const updated = { ...prev, [key]: val };
      if (key === 'phone' && prev.isWhatsappSame) {
        updated.whatsappNumber = val;
      }
      return updated;
    });
  };

  const confirmReservation = async () => {
    if (!sessionType) {
      return setState({ loading: false, error: 'Please choose a consultation mode (Online or In-Clinic).' });
    }
    if (!slotId) {
      return setState({ loading: false, error: 'Please select an open time slot.' });
    }
    if (!patientInfo.name || !patientInfo.email || !patientInfo.phone) {
      return setState({ loading: false, error: 'Please provide your full name, email, and phone number.' });
    }
    if (!user && !/^\d{6}$/.test(emailOtp.trim())) {
      return setState({ loading: false, error: 'Please verify your email: tap "Send code", then enter the 6-digit code sent to your email.' });
    }

    setState({ loading: true, error: '' });
    try {
      const payload = {
        availabilityId: slotId,
        sessionType,
        whatsappNotificationRequested: true,
        emailOtp: user ? undefined : emailOtp.trim(),
        notes: patientInfo.notes,
        guestInfo: {
          name: patientInfo.name,
          email: patientInfo.email,
          phone: patientInfo.phone,
          whatsappNumber: patientInfo.isWhatsappSame ? patientInfo.phone : (patientInfo.whatsappNumber || patientInfo.phone),
          isWhatsappSame: patientInfo.isWhatsappSame,
        },
      };

      const { appointment } = await appointmentService.create(payload);
      // Navigate to checkout with 10-minute hold active
      navigate(`/checkout/${appointment._id}`);
    } catch (err) {
      setState({ loading: false, error: err.message });
      if (err.status === 409) {
        setSlotId('');
        reload();
      }
    }
  };

  return (
    <>
      <div className="page-head">
        <div className="container">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
            <span className="badge badge-ok"><CheckCircle size={14} /> Official Consultation Desk</span>
          </div>
          <h1>{settings.bookingTitle || `Book Consultation with ${therapist.professionalName}`}</h1>
          <p>Select your mode, choose a slot, and lock your {settings.reservationHoldMinutes || 10}-minute reservation token.</p>
        </div>
      </div>

      <div className="container page-body">
        <div className="profile-grid">
          <div>
            {/* Step 1: Mode */}
            <div className="form-card" style={{ marginBottom: '1.5rem' }}>
              <SessionType
                therapist={therapist}
                value={sessionType}
                onChange={(v) => { setSessionType(v); setSlotId(''); }}
              />
            </div>

            {/* Step 2: Date & Time */}
            <div className="form-card" style={{ marginBottom: '1.5rem' }}>
              <DateTimePicker
                slots={slots}
                sessionType={sessionType}
                value={slotId}
                onChange={setSlotId}
              />
              <div className="alert" style={{ marginTop: '1rem', alignItems: 'flex-start', background: '#f0f9f9' }}>
                <div>
                  <strong>Need a different day or time?</strong>
                  <p style={{ margin: '.3rem 0 .6rem' }}>
                    Only the clinic's open schedule can be booked online. If your preferred time is not
                    listed, request it on WhatsApp — the clinic can open a special slot for you, or help
                    you pick the closest available time above.
                  </p>
                  <div className="btn-row">
                    <a className="btn btn-secondary btn-sm" target="_blank" rel="noopener noreferrer"
                      href={`https://wa.me/${settings.adminWhatsapp || '923408013664'}?text=${encodeURIComponent('Assalam-o-Alaikum, I want to request a consultation time outside the online schedule. My preferred day/time is: ')}`}>
                      📱 Request a time on WhatsApp
                    </a>
                    <a className="btn btn-ghost btn-sm" href="/contact">Contact form</a>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 3: Patient Information & WhatsApp Checkbox */}
            <div className="form-card" style={{ marginBottom: '1.5rem' }}>
              <h3 style={{ margin: '0 0 0.5rem' }}>3. Patient Details & WhatsApp Confirmation</h3>
              <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
                {user ? `Booking as logged-in patient: ${user.name}` : 'No account needed! Book directly as a guest.'}
              </p>

              {/* Cancellation & Refund Policy Box */}
              <div style={{
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '8px',
                padding: '1rem',
                marginBottom: '1.25rem'
              }}>
                <h4 style={{ margin: '0 0 0.4rem', fontSize: '0.9rem', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>📌</span> Cancellation & Refund Policy Notice
                </h4>
                <p style={{ margin: '0 0 0.5rem', fontSize: '0.82rem', color: '#475569', lineHeight: 1.4 }}>
                  If you need to cancel your confirmed session, administrative deductions apply as per our policy:
                </p>
                <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.82rem', color: '#475569', lineHeight: 1.5 }}>
                  <li><strong>24+ hours before session:</strong> {settings.cancel24hDeductionPercent ?? 10}% deduction ({100 - (settings.cancel24hDeductionPercent ?? 10)}% refund).</li>
                  <li><strong>12 to 24 hours before session:</strong> {settings.cancel12to24hDeductionPercent ?? 30}% deduction ({100 - (settings.cancel12to24hDeductionPercent ?? 30)}% refund).</li>
                  <li><strong>Less than 12 hours:</strong> {settings.cancelUnder12hDeductionPercent ?? 50}% deduction ({100 - (settings.cancelUnder12hDeductionPercent ?? 50)}% refund).</li>
                </ul>
              </div>

              <div className="grid-2">
                <Input
                  label="Patient Full Name"
                  value={patientInfo.name}
                  onChange={setField('name')}
                  required
                  placeholder="e.g. Ayesha Khan"
                />
                <Input
                  label="Email Address"
                  type="email"
                  value={patientInfo.email}
                  onChange={setField('email')}
                  required
                  placeholder="e.g. ayesha@example.com"
                  hint="Appointment confirmation & meeting link are delivered here."
                />
              </div>

              {!user && (
                <div style={{ background: '#F1EDE4', border: '1px solid #E5E0D5', borderRadius: 12, padding: '1rem', margin: '0 0 1rem' }}>
                  <strong style={{ display: 'block', marginBottom: '.35rem' }}>Verify your email</strong>
                  <p style={{ margin: '0 0 .7rem', color: 'var(--muted)', fontSize: '.9rem' }}>
                    Booking updates are sent to your email, so we first confirm it is real.
                    Tap Send code, then enter the 6-digit code from your inbox.
                  </p>
                  <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap', alignItems: 'end' }}>
                    <div style={{ flex: '1 1 180px' }}>
                      <Input label="6-digit email code" value={emailOtp} inputMode="numeric" maxLength={6}
                        onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 123456" />
                    </div>
                    <button type="button" className="btn btn-secondary" onClick={sendEmailCode} disabled={otpState.sending}>
                      {otpState.sending ? 'Sending…' : otpState.sent ? 'Resend code' : 'Send code'}
                    </button>
                  </div>
                  {otpState.message && <p style={{ margin: '.6rem 0 0', fontSize: '.9rem' }}>{otpState.message}</p>}
                </div>
              )}

              <Input
                label="Mobile Phone Number"
                type="tel"
                value={patientInfo.phone}
                onChange={setField('phone')}
                required
                placeholder="0300 1234567"
              />

              {/* WhatsApp Checkbox with WhatsApp Icon */}
              <div style={{
                background: 'var(--aqua)',
                border: '1.5px solid var(--line)',
                borderRadius: 'var(--r-sm)',
                padding: '1rem',
                margin: '1rem 0',
              }}>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={patientInfo.isWhatsappSame}
                    onChange={setField('isWhatsappSame')}
                    style={{ marginTop: '3px', width: '18px', height: '18px', accentColor: '#25D366' }}
                  />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: '#075E54' }}>
                      {/* WhatsApp SVG Icon */}
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="#25D366">
                        <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm.01 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.196 8.196 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24zm4.52 11.55c-.25-.13-1.47-.72-1.7-.81-.23-.08-.39-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.02-1.25-.75-.67-1.26-1.5-1.41-1.75-.15-.25-.02-.39.11-.51.11-.11.25-.29.37-.44.12-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.77 2.7 4.29 3.79.6.26 1.07.41 1.44.53.6.19 1.15.16 1.59.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.11-.22-.18-.47-.31z"/>
                      </svg>
                      <span>My WhatsApp is on this same phone number</span>
                    </div>
                    <span style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
                      Send instant booking confirmation, appointment details, and consultation reminders directly to WhatsApp.
                    </span>
                  </div>
                </label>

                {!patientInfo.isWhatsappSame && (
                  <div style={{ marginTop: '0.75rem', paddingLeft: '2rem' }}>
                    <Input
                      label="Alternative WhatsApp Number"
                      type="tel"
                      value={patientInfo.whatsappNumber}
                      onChange={setField('whatsappNumber')}
                      placeholder="e.g. 0300 9876543"
                    />
                  </div>
                )}
              </div>

              <Input
                label="Reason for Consultation / Primary Concerns (Optional & Strictly Confidential)"
                as="textarea"
                value={patientInfo.notes}
                onChange={setField('notes')}
                placeholder="e.g. Feeling overwhelmed with stress and anxiety, looking for coping strategies and CBT guidance..."
                hint="Your notes are confidential and viewed only by Dr. Seema."
              />
            </div>
          </div>

          <BookingSummary
            therapist={therapist}
            slot={slot}
            sessionType={sessionType}
            onConfirm={confirmReservation}
            loading={state.loading}
            error={state.error}
            isWhatsappChecked={patientInfo.isWhatsappSame}
          />
        </div>
      </div>
    </>
  );
}