import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Wallet, ShieldCheck, Lock, Clock, CheckCircle2, Upload, MessageCircle, Copy, Check, Download, Printer, X } from 'lucide-react';
import { appointmentService } from '../services/appointmentService.js';
import { paymentService } from '../services/paymentService.js';
import useAsync from '../hooks/useAsync.js';
import { useToast, useConfirm } from '../context/UIContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { formatCurrency } from '../utils/formatCurrency.js';
import { formatDateTime } from '../utils/formatDate.js';

function useCountdown(iso) {
  const [left, setLeft] = useState(() => (iso ? new Date(iso) - Date.now() : 0));
  useEffect(() => {
    if (!iso) return undefined;
    const t = setInterval(() => setLeft(new Date(iso) - Date.now()), 1000);
    return () => clearInterval(t);
  }, [iso]);
  return Math.max(0, Math.floor(left / 1000));
}

export default function Checkout() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { settings } = useSettings();
  const { data, loading, error } = useAsync(() => appointmentService.get(appointmentId), [appointmentId]);

  const [paymentMethod, setPaymentMethod] = useState('easypaisa');
  const [receiptFile, setReceiptFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  useEffect(() => {
    if (isSubmitted) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [isSubmitted]);

  const [sender, setSender] = useState({
    title: '',
    number: '',
  });

  const [state, setState] = useState({ busy: false, stage: '', error: '' });
  const dataAppointment = data?.appointment;
  const secs = useCountdown(dataAppointment?.reservationExpiresAt);

  const ADMIN_WHATSAPP = settings.adminWhatsapp || '923408013664';
  const holdMins = settings.reservationHoldMinutes || 10;
  const clinicAccounts = {
    easypaisa: {
      label: 'EasyPaisa Mobile Account',
      title: settings.easypaisaTitle || 'Dr. Seema',
      number: settings.easypaisaNumber || '0340-8013664',
      bankName: 'EasyPaisa / Telenor Microfinance',
      qrImage: '/images/easypaisa-qr.png',
    },
    jazzcash: {
      label: 'JazzCash Mobile Account',
      title: settings.jazzcashTitle || 'Dr. Seema',
      number: settings.jazzcashNumber || '0340-8013664',
      bankName: 'JazzCash / Mobilink Microfinance',
      qrImage: '/images/easypaisa-qr.png',
    },
    raast: {
      label: 'Raast / Bank Transfer',
      title: settings.raastTitle || 'Dr. Seema',
      number: settings.raastIban || 'PK36MEZN0001234567890123',
      bankName: settings.raastBankName || 'Meezan Bank (Islamabad)',
      qrImage: '/images/easypaisa-qr.png',
    },
  };

  useEffect(() => {
    const pName = dataAppointment?.patient?.name || dataAppointment?.guestInfo?.name;
    const pPhone = dataAppointment?.patient?.phone || dataAppointment?.guestInfo?.phone;
    if (pName || pPhone) {
      setSender((prev) => ({
        title: prev.title || pName || '',
        number: prev.number || pPhone || '',
      }));
    }
  }, [dataAppointment]);

  if (loading) return <div className="container" style={{ padding: '3rem 0' }}><Loader label="Securing reservation..." /></div>;
  if (error) return <div className="container page-body"><ErrorMessage>{error}</ErrorMessage></div>;

  const a = dataAppointment;
  const isReview = isSubmitted || a.bookingStatus === 'pending_review';
  if (a.bookingStatus !== 'pending_payment' && a.bookingStatus !== 'pending_review' && !isSubmitted) {
    return <Navigate to={`/payment-result/${a._id}`} replace />;
  }

  const expired = secs === 0 && !isReview;
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');

  const currentAccount = clinicAccounts[paymentMethod];

  const handleCopyAccount = () => {
    navigator.clipboard.writeText(currentAccount.number);
    setCopied(true);
    toast.success('Account number copied to clipboard.');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setReceiptFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleUploadReceipt = async (e) => {
    e.preventDefault();
    if (expired) {
      return setState({ busy: false, stage: '', error: 'This hold has expired. Please select a slot again.' });
    }
    if (!receiptFile) {
      return setState({ busy: false, stage: '', error: 'Please upload your payment screenshot / receipt before submitting.' });
    }

    setState({ busy: true, stage: 'Uploading payment receipt to server...', error: '' });

    try {
      const formData = new FormData();
      formData.append('appointmentId', a._id);
      formData.append('method', paymentMethod);
      formData.append('amount', a.amount);
      formData.append('receipt', receiptFile);
      formData.append('walletDetails', JSON.stringify({
        walletType: paymentMethod,
        accountNumber: sender.number,
        accountTitle: sender.title,
      }));

      await paymentService.uploadManualReceipt(formData);

      setState({ busy: false, stage: '', error: '' });
      setIsSubmitted(true);
    } catch (err) {
      setState({ busy: false, stage: '', error: err.message || 'Failed to upload receipt. Please try again.' });
    }
  };

  const whatsappMessage = encodeURIComponent(
    `Assalam-o-Alaikum!\n\nI have transferred the appointment fee and uploaded the payment slip on the website.\n\n*Patient:* ${sender.title}\n*Appointment ID:* ${a.ticketNumber || a._id}\n*Method:* ${paymentMethod.toUpperCase()}\n*Amount:* ${formatCurrency(a.amount, a.currency)}\n\n.`
  );
  const whatsappUrl = `https://wa.me/${ADMIN_WHATSAPP}?text=${whatsappMessage}`;

  const cancel = async () => {
    const ok = await confirm({
      title: 'Cancel Reservation?',
      message: 'Are you sure you want to cancel this booking and release the held time slot?',
      confirmText: 'Yes, Release Slot',
      cancelText: 'Keep Slot',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await appointmentService.cancel(a._id);
      toast.info('Booking cancelled and time slot released.');
      navigate('/');
    } catch (err) {
      setState({ busy: false, stage: '', error: err.message });
    }
  };

  return (
    <>
      {/* SUCCESS MODAL OVERLAY WITH CLOSE BUTTON */}
      {isReview && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1rem',
          backdropFilter: 'blur(5px)'
        }}>
          <div className="form-card modal-sheet" style={{
            width: '100%',
            maxWidth: '560px',
            background: '#fff',
            borderRadius: 'var(--r-md)',
            padding: '2rem 1.5rem',
            textAlign: 'center',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 10px 10px -5px rgba(0, 0, 0, 0.1)',
            position: 'relative'
          }}>
            
            {/* Top Right Cross Close Button */}
            <button
              type="button"
              onClick={() => navigate('/')}
              style={{
                position: 'absolute',
                top: '1rem',
                right: '1rem',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--muted)',
                padding: '0.4rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '50%',
                transition: 'background 0.2s'
              }}
              title="Close"
            >
              <X size={20} />
            </button>

            <div style={{
              width: '60px', height: '60px', borderRadius: '50%', background: 'var(--aqua)',
              color: 'var(--teal-strong)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem'
            }}>
              <CheckCircle2 size={32} />
            </div>
            
            <h2 style={{ color: 'var(--teal-dark)', marginBottom: '0.4rem', fontSize: '1.5rem' }}>Payment Slip Received!</h2>
            <p style={{ color: 'var(--muted)', fontSize: '0.95rem', marginBottom: '1.25rem' }}>
              Your payment receipt has been successfully uploaded and submitted for verification. Your slot is safely held.
            </p>

            {/* Reference ID Box with Copy Button */}
            <div style={{
              background: '#F0FDFA', border: '1.5px dashed var(--teal-strong)',
              borderRadius: 'var(--r-sm)', padding: '1rem', marginBottom: '1.25rem', textAlign: 'center'
            }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--muted)', display: 'block', marginBottom: '0.25rem' }}>
                Your Appointment Reference ID
              </span>
              
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', margin: '0.4rem 0' }}>
                <strong style={{ fontSize: '1.2rem', fontFamily: 'monospace', color: 'var(--teal-dark)', letterSpacing: '0.05em' }}>
                  {a.ticketNumber || a._id}
                </strong>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(a.ticketNumber || a._id);
                    setCopiedTicket(true);
                    toast.success('Appointment Reference ID copied to clipboard!');
                    setTimeout(() => setCopiedTicket(false), 2200);
                  }}
                  style={{
                    background: copiedTicket ? '#059669' : 'var(--teal-strong)', color: '#fff', border: 'none',
                    borderRadius: '4px', padding: '0.35rem 0.7rem', cursor: 'pointer',
                    fontSize: '0.8rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem'
                  }}
                >
                  {copiedTicket ? <><Check size={13} /> Copied!</> : <><Copy size={13} /> Copy ID</>}
                </button>
              </div>

              <p style={{ fontSize: '0.8rem', color: '#0F766E', margin: '0.4rem 0 0' }}>
                Save this ID! You can use <strong>"Track Status"</strong> anytime in the top menu to check your approval status.
              </p>
            </div>

            {/* WhatsApp Alert Box */}
            <div style={{ background: 'var(--cream)', padding: '0.9rem', borderRadius: 'var(--r-sm)', marginBottom: '1.25rem', border: '1px solid var(--line)' }}>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                  background: '#25D366', color: '#fff', padding: '0.75rem 1.25rem',
                  borderRadius: 'var(--r-sm)', fontWeight: 700, textDecoration: 'none', fontSize: '0.95rem'
                }}
              >
                <MessageCircle size={18} /> Send Slip Alert on WhatsApp
              </a>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Button variant="secondary" onClick={() => window.print()} style={{ fontSize: '0.9rem' }}>
                <Printer size={15} /> Print Slip
              </Button>
              <Button variant="secondary" onClick={() => navigate(`/payment-result/${a._id}`)} style={{ fontSize: '0.9rem' }}>
                View Status Details
              </Button>
              <Button variant="primary" onClick={() => navigate('/')} style={{ fontSize: '0.9rem' }}>
                Return to Home
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="page-head">
        <div className="container">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
            <span className="badge badge-ok">
              <Lock size={13} /> Direct Transfer & Slip Verification
            </span>
          </div>
          <h1>Complete Your Consultation Payment</h1>
          <p>Transfer fee via EasyPaisa, JazzCash, or Bank and upload your payment slip for immediate verification.</p>
        </div>
      </div>

      <div className="container page-body">
        {/* Progress Bar */}
        <div style={{
          background: '#fff',
          border: '1px solid var(--line)',
          borderRadius: 'var(--r-md)',
          padding: '1.25rem',
          marginBottom: '2rem',
        }}>
          <div className="steps-3">
            <div>
              <div style={{
                width: '32px', height: '32px', borderRadius: '50%', margin: '0 auto 0.5rem',
                background: 'var(--teal-strong)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700
              }}>✓</div>
              <strong style={{ fontSize: '0.9rem', color: 'var(--teal-dark)' }}>1. Slot Reserved</strong>
              <p style={{ fontSize: '0.78rem', color: 'var(--muted)', margin: '0.2rem 0 0' }}>Time slot locked for you</p>
            </div>

            <div>
              <div style={{
                width: '32px', height: '32px', borderRadius: '50%', margin: '0 auto 0.5rem',
                background: 'var(--teal-strong)',
                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700
              }}>2</div>
              <strong style={{ fontSize: '0.9rem', color: 'var(--teal-dark)' }}>2. Transfer & Upload Slip</strong>
              <p style={{ fontSize: '0.78rem', color: 'var(--muted)', margin: '0.2rem 0 0' }}>Upload payment screenshot</p>
            </div>

            <div>
              <div style={{
                width: '32px', height: '32px', borderRadius: '50%', margin: '0 auto 0.5rem',
                background: 'var(--line)',
                color: 'var(--muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700
              }}>3</div>
              <strong style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>3. Booking Confirmed</strong>
              <p style={{ fontSize: '0.78rem', color: 'var(--muted)', margin: '0.2rem 0 0' }}>WhatsApp & appointment slip issued</p>
            </div>
          </div>
        </div>

        {/* Lock Banner */}
        <div style={{
          background: expired ? 'var(--danger-bg)' : 'var(--warn-bg)',
          color: expired ? 'var(--danger)' : 'var(--warn)',
          border: '1.5px solid currentColor',
          borderRadius: 'var(--r-md)',
          padding: '1rem 1.25rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '2rem',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Clock size={24} style={{ flexShrink: 0 }} />
            <div>
              <strong>{expired ? 'Reservation Expired' : `${holdMins}-Minute Slot Hold Active`}</strong>
              <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem', opacity: 0.9 }}>
                {expired
                  ? `Your ${holdMins}-minute window passed. Please book again.`
                  : `Complete transfer and upload your slip before timer runs out.`}
              </p>
            </div>
          </div>
          {!expired && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Time Left:</span>
              <span className="countdown" style={{ fontSize: '1.5rem', fontWeight: 800, fontFamily: 'monospace' }}>
                {mm}:{ss}
              </span>
            </div>
          )}
        </div>

        <div className="profile-grid">
          <div>
            <form className="form-card" onSubmit={handleUploadReceipt}>
              <h2 style={{ fontSize: '1.35rem', marginTop: 0, marginBottom: '1.25rem', color: 'var(--teal-dark)' }}>
                1. Choose Transfer Account
              </h2>

              <ErrorMessage>{state.error}</ErrorMessage>

              <div className="method-grid">
                <button
                  type="button"
                  className="choice"
                  aria-pressed={paymentMethod === 'easypaisa'}
                  onClick={() => setPaymentMethod('easypaisa')}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', padding: '0.85rem' }}
                >
                  <Wallet size={20} color={paymentMethod === 'easypaisa' ? 'var(--teal-dark)' : 'var(--muted)'} />
                  <strong style={{ fontSize: '0.9rem' }}>EasyPaisa</strong>
                </button>

                <button
                  type="button"
                  className="choice"
                  aria-pressed={paymentMethod === 'jazzcash'}
                  onClick={() => setPaymentMethod('jazzcash')}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', padding: '0.85rem' }}
                >
                  <Wallet size={20} color={paymentMethod === 'jazzcash' ? 'var(--teal-dark)' : 'var(--muted)'} />
                  <strong style={{ fontSize: '0.9rem' }}>JazzCash</strong>
                </button>

                <button
                  type="button"
                  className="choice"
                  aria-pressed={paymentMethod === 'raast'}
                  onClick={() => setPaymentMethod('raast')}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', padding: '0.85rem' }}
                >
                  <ShieldCheck size={20} color={paymentMethod === 'raast' ? 'var(--teal-dark)' : 'var(--muted)'} />
                  <strong style={{ fontSize: '0.9rem' }}>Bank / Raast</strong>
                </button>
              </div>

              <div className="pay-box">
                <div>
                  <span className="badge badge-ok" style={{ marginBottom: '0.5rem' }}>{currentAccount.label}</span>
                  <p style={{ margin: '0.25rem 0', fontSize: '0.85rem', color: 'var(--muted)' }}>
                    Account Title: <strong style={{ color: 'var(--teal-dark)' }}>{currentAccount.title}</strong>
                  </p>
                  <div className="pay-number-row">
                    <span className="pay-number">
                      {currentAccount.number}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyAccount}
                      style={{
                        background: '#fff', border: '1px solid var(--line)', borderRadius: '4px',
                        padding: '0.25rem 0.5rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem'
                      }}
                    >
                      {copied ? <><Check size={14} color="green" /> Copied</> : <><Copy size={14} /> Copy</>}
                    </button>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--muted)' }}>{currentAccount.bankName}</p>
                </div>

                <div className="pay-qr-col">
                  <div className="pay-qr">
                    <img
                      src={currentAccount.qrImage}
                      alt="Payment QR Code"
                      style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '4px' }}
                      onError={(e) => { e.target.style.display = 'none'; }}
                    />
                  </div>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--teal-dark)', textAlign: 'center' }}>
                    Scan & Pay Now
                  </span>
                </div>
              </div>

              <h2 style={{ fontSize: '1.25rem', marginTop: 0, marginBottom: '1rem', color: 'var(--teal-dark)' }}>
                2. Upload Payment Slip / Screenshot
              </h2>

              <div className="grid-2">
                <Input
                  label="Your Account Name"
                  value={sender.title}
                  onChange={(e) => setSender({ ...sender, title: e.target.value })}
                  required
                  placeholder="Sender's account name"
                />
                <Input
                  label="Your Mobile / Account No."
                  type="tel"
                  value={sender.number}
                  onChange={(e) => setSender({ ...sender, number: e.target.value })}
                  required
                  placeholder="0300 1234567"
                />
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                  Payment Screenshot / Slip *
                </label>
                <label style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  border: '2px dashed var(--teal-strong)', borderRadius: 'var(--r-sm)', padding: '1.5rem',
                  background: 'var(--cream)', cursor: 'pointer', textAlign: 'center'
                }}>
                  <Upload size={28} color="var(--teal-strong)" style={{ marginBottom: '0.5rem' }} />
                  <span style={{ fontWeight: 600, color: 'var(--teal-dark)' }}>
                    {receiptFile ? receiptFile.name : 'Click to upload payment screenshot'}
                  </span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '0.25rem' }}>
                    Supports JPG, PNG, JPEG (Max 5MB)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />
                </label>

                {previewUrl && (
                  <div style={{ marginTop: '0.75rem', textAlign: 'center' }}>
                    <img
                      src={previewUrl}
                      alt="Receipt Preview"
                      style={{ maxHeight: '160px', borderRadius: 'var(--r-sm)', border: '1px solid var(--line)' }}
                    />
                  </div>
                )}
              </div>

              {state.busy && (
                <div style={{ background: 'var(--aqua)', padding: '1rem', borderRadius: 'var(--r-sm)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div className="spinner" />
                  <span style={{ fontWeight: 600, color: 'var(--teal-dark)' }}>{state.stage}</span>
                </div>
              )}

              <div className="btn-row">
                <Button
                  type="submit"
                  disabled={expired || state.busy || !receiptFile}
                  loading={state.busy}
                  style={{ flex: 1, padding: '1rem 1.5rem', fontSize: '1.05rem' }}
                >
                  <CheckCircle2 size={18} /> Submit Payment Slip ({formatCurrency(a.amount, a.currency)})
                </Button>
                <Button variant="ghost" onClick={cancel} disabled={state.busy}>
                  Cancel
                </Button>
              </div>
            </form>
          </div>

          <aside className="summary" aria-label="Order summary">
            <h3 style={{ marginTop: 0, borderBottom: '1px solid var(--line)', paddingBottom: '0.75rem' }}>Booking Summary</h3>
            <dl>
              <dt>Consultant</dt>
              <dd>{a.therapist?.professionalName || 'Dr. Seema'}</dd>

              <dt>Consultation Mode</dt>
              <dd>{a.sessionType === 'online' ? '🌐 Online Video Call' : '🏥 In-Clinic Visit'}</dd>

              <dt>Patient</dt>
              <dd>{a.patient?.name || a.guestInfo?.name || 'Valued Patient'}</dd>

              <dt>Appointment Slot</dt>
              <dd>{formatDateTime(a.startTime)}</dd>

              <dt>Appointment Reference ID</dt>
              <dd style={{ fontFamily: 'monospace' }}>{a.ticketNumber || 'GENERATING...'}</dd>
            </dl>

            <div className="total">
              <span>Total Payable</span>
              <span style={{ color: 'var(--teal-strong)' }}>{formatCurrency(a.amount, a.currency)}</span>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}