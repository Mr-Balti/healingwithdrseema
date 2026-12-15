import { useParams, Link } from 'react-router-dom';
import {
  CheckCircle2,
  Calendar,
  Clock,
  MapPin,
  Video,
  Printer,
  AlertCircle,
  ExternalLink,
  Hourglass,
  RefreshCw,
  MessageCircle
} from 'lucide-react';
import { appointmentService } from '../services/appointmentService.js';
import useAsync from '../hooks/useAsync.js';
import { useSettings } from '../context/SettingsContext.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Button from '../components/common/Button.jsx';
import { formatCurrency } from '../utils/formatCurrency.js';
import { formatDateTime, formatDay, formatTime } from '../utils/formatDate.js';
import Invoice from '../components/Invoice.jsx';

export default function PaymentResult() {
  const { appointmentId } = useParams();
  const { settings } = useSettings();
  const { data, loading, error, refetch } = useAsync(() => appointmentService.get(appointmentId), [appointmentId]);

  if (loading) return <div className="container" style={{ padding: '3rem 0' }}><Loader label="Retrieving your confirmed appointment details..." /></div>;
  if (error) return <div className="container page-body"><ErrorMessage>{error}</ErrorMessage></div>;

  const { appointment: a, payment: p } = data;
  const isConfirmed = a.bookingStatus === 'confirmed' || a.bookingStatus === 'completed';
  const isPendingReview = a.bookingStatus === 'pending_review';
  const isOnline = a.sessionType === 'online';

  const patientName = a.patient?.name || a.guestInfo?.name || 'Valued Patient';
  const patientPhone = a.patient?.phone || a.guestInfo?.phone || '';
  const appointmentRef = a.ticketNumber || `SEM-${a._id.slice(-6).toUpperCase()}-PK`;
  const receiptNum = p?.receiptNumber || `INV-${appointmentRef}`; // stable across re-prints

  const adminProvidedLink = a.sessionDetails?.meetingLink || '';
  const clinicAddress = a.sessionDetails?.clinicAddress || settings.clinicAddress || 'Dr. Seema Psychological Consultancy Clinic, Suite 402, Executive Healthcare Plaza, F-8 Markaz, Islamabad';
  const clinicWhatsappNumber = settings.adminWhatsapp || '923408013664';
  const slotDuration = a.startTime && a.endTime
    ? Math.max(15, Math.round((new Date(a.endTime) - new Date(a.startTime)) / 60000))
    : (settings.sessionDurationMinutes || 40);

  const requestLinkWhatsappText = encodeURIComponent(
    `Assalam-o-Alaikum Dr. Seema Team!\n\n` +
    `My online consultation is confirmed.\n` +
    `📋 *Appointment ID:* ${appointmentRef}\n` +
    `👤 *Patient Name:* ${patientName}\n` +
    `📅 *Date & Time:* ${formatDateTime(a.startTime)}\n\n` +
    `Please share the online video meeting link for my session.`
  );
  const clinicWhatsappUrl = `https://wa.me/${clinicWhatsappNumber}?text=${requestLinkWhatsappText}`;
  const calStamp = (d) => new Date(d).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const googleCalUrl = a.startTime ? `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`Consultation with ${a.therapist?.professionalName || 'Dr. Seema'}`)}&dates=${calStamp(a.startTime)}/${calStamp(a.endTime || a.startTime)}&details=${encodeURIComponent(`Appointment ID: ${appointmentRef}`)}` : '';
  const downloadIcs = () => {
    const ics = ['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT',`UID:${appointmentRef}@healingwithdrseema`,`DTSTART:${calStamp(a.startTime)}`,`DTEND:${calStamp(a.endTime || a.startTime)}`,`SUMMARY:Consultation (${appointmentRef})`,'END:VEVENT','END:VCALENDAR'].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const link = document.createElement('a'); link.href = url; link.download = `${appointmentRef}.ics`; link.click();
    URL.revokeObjectURL(url);
  };

  if (isPendingReview) {
    const adminWhatsappText = encodeURIComponent(
      `Assalam-o-Alaikum Dr. Seema Team!\n\nI have uploaded my payment slip for Appointment ID: ${appointmentRef}.\nPatient: ${patientName}\nAmount: ${formatCurrency(a.amount, a.currency)}\n\nPlease verify and confirm my appointment.`
    );
    return (
      <div className="container page-body" style={{ maxWidth: '680px', margin: '2rem auto' }}>
        <div className="form-card" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            background: 'var(--aqua)',
            color: 'var(--teal-strong)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '1rem'
          }}>
            <Hourglass size={34} />
          </div>
          <h2 style={{ fontSize: '1.8rem', color: 'var(--teal-dark)', marginBottom: '0.5rem' }}>
            Payment Slip Under Verification
          </h2>
          <p style={{ color: 'var(--muted)', lineHeight: 1.6, marginBottom: '1.25rem' }}>
            We have received your payment slip for Appointment <strong>{appointmentRef}</strong>. Our administration team is cross-checking the transfer details. Your selected slot is safely held for you.
          </p>

          <div style={{
            background: '#F8FAFC',
            border: '1px solid var(--line)',
            borderRadius: 'var(--r-sm)',
            padding: '1.25rem',
            textAlign: 'left',
            marginBottom: '1.5rem',
            fontSize: '0.92rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span style={{ color: 'var(--muted)' }}>Patient Name:</span>
              <strong>{patientName}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span style={{ color: 'var(--muted)' }}>Scheduled Time:</span>
              <strong>{formatDateTime(a.startTime)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span style={{ color: 'var(--muted)' }}>Consultation Mode:</span>
              <strong>{isOnline ? 'Online Video Call' : 'In-Clinic Visit'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--muted)' }}>Amount:</span>
              <strong style={{ color: 'var(--teal-strong)' }}>{formatCurrency(a.amount, a.currency)}</strong>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
            <Button onClick={() => refetch()} variant="secondary">
              <RefreshCw size={16} /> Check Status Again
            </Button>
            <a
              href={`https://wa.me/${clinicWhatsappNumber}?text=${adminWhatsappText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
              style={{ background: '#25D366', textDecoration: 'none' }}
            >
              📱 Message Admin on WhatsApp
            </a>
          </div>

          <Button to="/" variant="ghost">Return to Home</Button>
        </div>
      </div>
    );
  }

  if (!isConfirmed) {
    return (
      <div className="container page-body" style={{ maxWidth: '640px', margin: '2rem auto' }}>
        <div className="form-card" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <AlertCircle size={54} color="var(--warn)" style={{ margin: '0 auto 1rem' }} />
          <h2 style={{ fontSize: '1.8rem', color: 'var(--teal-dark)', marginBottom: '0.5rem' }}>
            {a.bookingStatus === 'pending_payment' ? 'Payment Not Completed Yet' : 'Booking Inactive'}
          </h2>
          <p style={{ color: 'var(--muted)', lineHeight: 1.6, marginBottom: '1.5rem' }}>
            {a.bookingStatus === 'pending_payment'
              ? 'We have not received payment confirmation for this reservation. You can proceed to payment before the slot hold expires.'
              : 'This appointment was cancelled or expired. The slot has been released back to the calendar.'}
          </p>
          <div className="btn-row" style={{ justifyContent: 'center' }}>
            {a.bookingStatus === 'pending_payment' && (
              <Button to={`/checkout/${a._id}`}>Return to Checkout</Button>
            )}
            <Button to="/book" variant="secondary">Book Another Slot</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-body" style={{ maxWidth: '820px', margin: '1.5rem auto' }}>
      {/* Top Banner */}
      <div className="no-print" style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.4rem 1rem',
          borderRadius: '999px',
          background: 'var(--ok-bg)',
          color: 'var(--ok)',
          fontWeight: 700,
          fontSize: '0.95rem',
          marginBottom: '0.5rem',
        }}>
          <CheckCircle2 size={18} /> Appointment Confirmed & Scheduled
        </div>
        <h1 style={{ fontSize: '2.2rem', margin: '0.25rem 0', color: 'var(--teal-dark)' }}>
          Official Consultation Appointment Slip
        </h1>
        <p style={{ color: 'var(--muted)', margin: 0 }}>
          Appointment Reference ID: <strong style={{ fontFamily: 'monospace', color: 'var(--teal-dark)', fontSize: '1.1rem' }}>{appointmentRef}</strong>
        </p>
      </div>

      {/* CLINICAL APPOINTMENT SLIP CARD */}
      <div className="form-card no-print" style={{
        padding: 0,
        overflow: 'hidden',
        border: '2px solid var(--teal-strong)',
        boxShadow: '0 12px 32px rgba(23, 61, 67, 0.12)',
        marginBottom: '2rem',
      }}>
        {/* Slip Header Bar */}
        <div style={{
          background: 'var(--teal-dark)',
          color: '#fff',
          padding: '1.25rem 1.75rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}>
          <div>
            <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', opacity: 0.85 }}>
              Dr. Seema Psychological Consultancy
            </div>
            <strong style={{ fontSize: '1.35rem', letterSpacing: '-0.01em' }}>CLINICAL CONSULTATION APPOINTMENT SLIP</strong>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{
              background: '#25D366',
              color: '#fff',
              fontSize: '0.8rem',
              fontWeight: 800,
              padding: '0.3rem 0.75rem',
              borderRadius: '999px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}>
              CONFIRMED & SCHEDULED
            </span>
          </div>
        </div>

        {/* Slip Body Grid */}
        <div style={{ padding: '1.75rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
            <div>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase' }}>Patient Name</span>
              <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--teal-dark)' }}>{patientName}</div>
              <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>{patientPhone}</span>
            </div>

            <div>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase' }}>Consultant</span>
              <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--teal-dark)' }}>{a.therapist?.professionalName || 'Dr. Seema Ahmed'}</div>
              <span style={{ fontSize: '0.85rem', color: 'var(--teal-strong)', fontWeight: 600 }}>Consultant Clinical Psychologist</span>
            </div>

            <div>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase' }}>Mode of Consultancy</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '1.15rem', fontWeight: 700, color: 'var(--teal-dark)' }}>
                {isOnline ? <Video size={18} color="var(--teal-strong)" /> : <MapPin size={18} color="var(--teal-strong)" />}
                {isOnline ? 'Online Video Call' : 'In-Clinic Visit'}
              </div>
              <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>{slotDuration} Minutes Private Clinical Session</span>
            </div>

            <div>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase' }}>Appointment Reference ID</span>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, fontFamily: 'monospace', color: 'var(--teal-strong)' }}>{appointmentRef}</div>
              <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>Receipt: {receiptNum}</span>
            </div>
          </div>

          {/* Schedule Highlights */}
          <div style={{
            background: 'var(--aqua)',
            border: '1px solid var(--line)',
            borderRadius: 'var(--r-sm)',
            padding: '1.25rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
            gap: '1rem',
            alignItems: 'center',
            marginBottom: '1.5rem',
          }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 600, textTransform: 'uppercase' }}>Session Date</span>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--teal-dark)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Calendar size={18} color="var(--teal-strong)" /> {formatDay(a.startTime)}
              </div>
            </div>

            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 600, textTransform: 'uppercase' }}>Scheduled Time</span>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--teal-dark)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Clock size={18} color="var(--teal-strong)" /> {formatTime(a.startTime)} PKT
              </div>
            </div>

            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 600, textTransform: 'uppercase' }}>Payment Verified</span>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--ok)' }}>
                {formatCurrency(a.amount, a.currency)} (Paid)
              </div>
            </div>
          </div>

          {/* Mode Instructions Box */}
          <div style={{
            background: isOnline ? '#F0F9FF' : '#F6FAF7',
            border: `1.5px solid ${isOnline ? '#BAE6FD' : '#BBF7D0'}`,
            borderRadius: 'var(--r-sm)',
            padding: '1.25rem',
            marginBottom: '1.5rem',
          }}>
            <h4 style={{ margin: '0 0 0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: isOnline ? '#0369A1' : '#15803D' }}>
              {isOnline ? <Video size={20} /> : <MapPin size={20} />}
              {isOnline ? 'Online Video Consultation Instructions' : 'In-Clinic Appointment Instructions'}
            </h4>
{isOnline ? (
              adminProvidedLink ? (
                <div>
                  <p style={{ margin: '0 0 1rem', fontSize: '0.95rem', color: '#1E293B', lineHeight: 1.5 }}>
                    Please join using the link below on <strong>{formatDay(a.startTime)}</strong> at <strong>{formatTime(a.startTime)} PKT</strong>.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                    <a
                      href={adminProvidedLink.startsWith('http') ? adminProvidedLink : `https://${adminProvidedLink}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary"
                      style={{ 
                        background: '#0284C7', 
                        color: '#ffffff', 
                        textDecoration: 'none', 
                        display: 'inline-flex !important', 
                        WebkitPrintColorAdjust: 'exact',
                        printColorAdjust: 'exact'
                      }}
                    >
                      <ExternalLink size={16} /> Join Video Consultation Room
                    </a>
                  </div>
                </div>
              ) : (
                // Baqi wahi purana code jab tak link na ho
                <div>
                  <p style={{ margin: '0 0 1rem', fontSize: '0.95rem', color: '#1E293B', lineHeight: 1.5 }}>
                    Our clinic team will share your private video meeting link via WhatsApp and update it here <strong>15–20 minutes prior</strong> to your scheduled session. You can also connect with us on WhatsApp right now to coordinate.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                    <a
                      href={clinicWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary"
                      style={{ background: '#25D366', borderColor: '#25D366', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
                    >
                      <MessageCircle size={18} /> Contact on WhatsApp for Meeting Link
                    </a>
                    <Button size="sm" variant="secondary" onClick={() => refetch()}>
                      <RefreshCw size={14} /> Refresh for Link
                    </Button>
                  </div>
                </div>
              )
            ) : (
              <div>
                <p style={{ margin: '0 0 0.75rem', fontSize: '0.95rem', color: '#1E293B', lineHeight: 1.5 }}>
                  Please visit Dr. Seema's consulting suite in Islamabad. Bring any previous prescription or assessment records if available.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                  <span style={{ fontWeight: 700, color: '#166534' }}>
                    🏥 {clinicAddress}
                  </span>
                  <a
                    href={settings.clinicMapUrl || 'https://maps.google.com/?q=F-8+Markaz+Islamabad'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <MapPin size={14} /> Open in Google Maps
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* CLINICAL POLICY GUIDELINES */}
          <div style={{
            borderTop: '1px dashed var(--line)',
            paddingTop: '1.25rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
            gap: '1.25rem',
            fontSize: '0.85rem',
            color: 'var(--muted)',
          }}>
            <div>
              <strong style={{ color: 'var(--teal-dark)', display: 'block', marginBottom: '0.35rem' }}>
                ⏱️ Punctuality & Late Arrival Policy
              </strong>
              Please report to the clinic or connect online 10 minutes early. If more than 15 minutes late without prior notice, the remaining duration of your session will be maintained or rescheduled to prevent delays for succeeding patients.
            </div>

            <div>
              <strong style={{ color: 'var(--teal-dark)', display: 'block', marginBottom: '0.35rem' }}>
                🔄 Rescheduling & Cancellation Policy
              </strong>
              Cancellations 24+ hours prior incur a 10% administrative fee (90% refund). Cancellations between 12–24 hours prior incur a 30% fee (70% refund). Cancellations within 12 hours of the session incur a 50% fee (50% refund).
            </div>
          </div>
        </div>
      </div>

      {/* Professional bill — this is what prints (A4) */}
      <Invoice appointment={a} payment={p} settings={settings} />

      {/* Action Toolbar */}
      <div className="btn-row no-print" style={{ justifyContent: 'center', marginBottom: '3rem' }}>
        <Button onClick={() => window.print()} variant="primary">
          <Printer size={18} /> Print / Save Bill (PDF)
        </Button>
        <a href={googleCalUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
          <Calendar size={18} /> Add to Google Calendar
        </a>
        <Button onClick={downloadIcs} variant="secondary">
          <Calendar size={18} /> Download .ics
        </Button>
        <Button to="/book" variant="secondary">
          <Calendar size={18} /> Book Another Session
        </Button>
        <Button to="/" variant="ghost">
          Return to Home
        </Button>
      </div>
    </div>
  );
}