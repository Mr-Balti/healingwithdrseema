import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { GoogleOAuthProvider, useGoogleLogin } from '@react-oauth/google';
import AppleLogin from 'react-apple-login';
import useAuth from '../hooks/useAuth.js';
import { useToast } from '../context/UIContext.jsx';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import { homeFor } from '../utils/roles.js';
import { UserCheck, MailCheck, ArrowLeft, RefreshCw } from 'lucide-react';

function isValidPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  if (digits === '1234567890' || digits === '0123456789') return false;
  if (digits.startsWith('03') && digits.length !== 11) return false;
  if (digits.startsWith('923') && digits.length !== 12) return false;
  return true;
}

function RegisterContent() {
  const { sendSignupOtp, verifySignupOtp, googleLogin: googleAuth, appleLogin: appleAuth } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [step, setStep] = useState('form'); // 'form' | 'otp'
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [state, setState] = useState({ loading: false, error: '' });

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (!isValidPhone(f.phone)) {
      return setState({ loading: false, error: 'Please enter a valid active mobile number (e.g. 0300 1234567 or +92 300 1234567).' });
    }
    if (f.password !== f.confirmPassword) {
      return setState({ loading: false, error: 'Passwords do not match.' });
    }
    setState({ loading: true, error: '' });
    try {
      const res = await sendSignupOtp({
        name: f.name.trim(),
        email: f.email.trim(),
        phone: f.phone.trim(),
        password: f.password,
        accountType: 'patient',
      });
      setStep('otp');
      setOtp('');
      setCooldown(res?.resendCooldownSeconds || 30);
      setState({ loading: false, error: '' });
      toast.success(`Verification code sent to ${f.email.trim()}`);
    } catch (err) {
      setState({ loading: false, error: err.message || 'Could not send verification code. Please check your email address.' });
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return setState({ loading: false, error: 'Please enter the 6-digit verification code sent to your email.' });
    }
    setState({ loading: true, error: '' });
    try {
      const user = await verifySignupOtp({ email: f.email.trim(), otp: cleanOtp });
      toast.success('Email verified and patient account created!');
      navigate(location.state?.from || homeFor(user.role), { replace: true });
    } catch (err) {
      setState({ loading: false, error: err.message });
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || state.loading) return;
    setState({ loading: true, error: '' });
    try {
      const res = await sendSignupOtp({
        name: f.name.trim(),
        email: f.email.trim(),
        phone: f.phone.trim(),
        password: f.password,
        accountType: 'patient',
      });
      setCooldown(res?.resendCooldownSeconds || 30);
      setState({ loading: false, error: '' });
      toast.success('A new 6-digit verification code has been sent to your email.');
    } catch (err) {
      setState({ loading: false, error: err.message });
    }
  };

  const googleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setState({ loading: true, error: '' });
      try {
        const user = await googleAuth(tokenResponse.access_token);
        navigate(location.state?.from || homeFor(user.role), { replace: true });
      } catch (err) {
        setState({ loading: false, error: err.message || 'Could not connect with Google.' });
      }
    },
    onError: () => setState({ loading: false, error: 'Google sign-in failed. Please try again.' }),
  });

  const handleAppleSuccess = async (response) => {
    setState({ loading: true, error: '' });
    try {
      const n = response?.user?.name;
      const user = await appleAuth({
        id_token: response?.response?.id_token || response?.authorization?.id_token,
        name: n ? `${n.firstName || ''} ${n.lastName || ''}`.trim() : '',
      });
      navigate(location.state?.from || homeFor(user.role), { replace: true });
    } catch (err) {
      setState({ loading: false, error: err.message || 'Could not connect with Apple ID.' });
    }
  };

  if (step === 'otp') {
    return (
      <div className="container page-body" style={{ maxWidth: '480px', margin: '2rem auto' }}>
        <form className="form-card auth-card" onSubmit={handleVerifyOtp}>
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <div style={{
              width: '56px', height: '56px', borderRadius: '50%',
              background: 'var(--aqua)', color: 'var(--teal-strong)',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.75rem',
            }}>
              <MailCheck size={28} />
            </div>
            <h1 style={{ fontSize: '1.75rem', margin: '0.2rem 0', color: 'var(--teal-dark)' }}>Verify Your Email</h1>
            <p style={{ color: 'var(--muted)', fontSize: '0.93rem', margin: '0.4rem 0 0' }}>
              We sent a 6-digit verification code to <strong style={{ color: 'var(--teal-dark)' }}>{f.email.trim()}</strong>.
              Enter it below to activate your account.
            </p>
          </div>

          <ErrorMessage>{state.error}</ErrorMessage>

          <div className="field">
            <label htmlFor="signup-otp">6-Digit Verification Code</label>
            <input
              id="signup-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="e.g. 482910"
              required
              style={{
                textAlign: 'center',
                fontSize: '1.5rem',
                letterSpacing: '0.45rem',
                fontWeight: 800,
                fontFamily: 'monospace',
              }}
            />
            <p className="hint">Check your Inbox or Spam folder. Code expires in 10 minutes.</p>
          </div>

          <Button type="submit" loading={state.loading} style={{ width: '100%', marginTop: '0.25rem' }}>
            Verify Email &amp; Create Account
          </Button>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.25rem', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => { setStep('form'); setState({ loading: false, error: '' }); }}
            >
              <ArrowLeft size={15} /> Change Email
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={cooldown > 0 || state.loading}
              onClick={handleResend}
            >
              <RefreshCw size={14} /> {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="container page-body" style={{ maxWidth: '480px', margin: '2rem auto' }}>
      <form className="form-card auth-card" onSubmit={handleSendOtp}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <span className="badge badge-ok" style={{ marginBottom: '0.5rem' }}>
            <UserCheck size={14} /> Patient Registration
          </span>
          <h1 style={{ fontSize: '1.9rem', margin: '0.25rem 0', color: 'var(--teal-dark)' }}>Create Patient Account</h1>
          <p style={{ color: 'var(--muted)', fontSize: '0.92rem', margin: 0 }}>
            We will verify your email with a 6-digit code before activating your account.
          </p>
        </div>

        <ErrorMessage>{state.error}</ErrorMessage>

        <Input
          label="Full Name"
          value={f.name}
          onChange={set('name')}
          required
          minLength={2}
          autoComplete="name"
          placeholder="e.g. Ayesha Khan"
        />

        <Input
          label="Active Email Address"
          type="email"
          value={f.email}
          onChange={set('email')}
          required
          autoComplete="email"
          placeholder="ayesha@gmail.com"
          hint="A 6-digit verification code will be sent to this email."
        />

        <Input
          label="Active Mobile Number"
          type="tel"
          value={f.phone}
          onChange={set('phone')}
          required
          autoComplete="tel"
          placeholder="0300 1234567"
          hint="Enter a valid 11-digit mobile number (e.g. 0300 1234567)."
        />

        <Input
          label="Password"
          type="password"
          value={f.password}
          onChange={set('password')}
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="At least 8 characters with letter & number"
        />

        <Input
          label="Confirm Password"
          type="password"
          value={f.confirmPassword}
          onChange={set('confirmPassword')}
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="Re-enter your password"
        />

        <label style={{ display: 'flex', gap: '.55rem', alignItems: 'flex-start', fontSize: '.9rem', margin: '.5rem 0 1rem', cursor: 'pointer' }}>
          <input type="checkbox" required style={{ marginTop: 3 }} />
          <span>
            I agree to the <a href="/terms" target="_blank" rel="noopener noreferrer">Terms</a>,{' '}
            <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a> and{' '}
            <a href="/refund-policy" target="_blank" rel="noopener noreferrer">Cancellation &amp; Refund Policy</a>,
            and I understand this is an outpatient service, not an emergency service.
          </span>
        </label>

        <Button type="submit" loading={state.loading} style={{ width: '100%', marginTop: '0.5rem' }}>
          Send Verification Code &amp; Continue
        </Button>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          margin: '1.5rem 0 1.25rem',
          color: 'var(--muted)',
          fontSize: '0.85rem',
          fontWeight: 600,
        }}>
          <div style={{ flex: 1, height: '1px', background: 'var(--line)' }} />
          <span style={{ padding: '0 0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>OR CONTINUE WITH</span>
          <div style={{ flex: 1, height: '1px', background: 'var(--line)' }} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center', width: '100%' }}>
          <button
            type="button"
            onClick={() => googleLogin()}
            disabled={state.loading}
            style={googleButtonStyle}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" style={{ minWidth: '18px' }}>
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            <span>Continue with Google</span>
          </button>

          <AppleLogin
            clientId={import.meta.env.VITE_APPLE_CLIENT_ID || "com.yourdomain.service"}
            redirectURI={window.location.origin + '/register'}
            callback={handleAppleSuccess}
            failure={() => setState({ ...state, error: 'Apple Registration Failed' })}
            render={(renderProps) => (
              <button
                type="button"
                onClick={renderProps.onClick}
                disabled={state.loading}
                style={appleButtonStyle}
              >
                <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24" style={{ minWidth: '18px' }}>
                  <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 4.17c.66-.81 1.11-1.93.99-3.06-.96.04-2.13.64-2.82 1.45-.6.7-1.13 1.84-.99 2.94.1.08.2.12.31.12.91 0 2.03-.59 2.51-1.45z"/>
                </svg>
                <span>Continue with Apple</span>
              </button>
            )}
          />
        </div>

        <div style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.92rem', color: 'var(--muted)' }}>
          <p style={{ margin: '0.35rem 0' }}>
            Already have an account? <Link to="/login" style={{ fontWeight: 600, color: 'var(--teal-strong)' }}>Log in here</Link>
          </p>
          <p style={{ margin: '0.5rem 0 0', borderTop: '1px solid var(--line)', paddingTop: '0.75rem' }}>
            Need to book without creating an account? <br />
            <Link to="/book" style={{ fontWeight: 600, color: 'var(--teal-dark)' }}>
              Book directly as a Guest
            </Link>
          </p>
        </div>
      </form>
    </div>
  );
}

export default function Register() {
  return (
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || "YOUR_GOOGLE_CLIENT_ID"}>
      <RegisterContent />
    </GoogleOAuthProvider>
  );
}

const googleButtonStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '10px',
  height: '42px',
  width: '100%',
  maxWidth: '380px',
  fontSize: '14px',
  fontWeight: '600',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  borderRadius: '4px',
  border: '1.5px solid var(--line)',
  backgroundColor: '#ffffff',
  color: '#3c4043',
  cursor: 'pointer',
  boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
  transition: 'background 0.15s',
};

const appleButtonStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '10px',
  height: '42px',
  width: '100%',
  maxWidth: '380px',
  fontSize: '14px',
  fontWeight: '600',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  borderRadius: '4px',
  border: 'none',
  backgroundColor: '#000000',
  color: '#ffffff',
  cursor: 'pointer',
  transition: 'opacity 0.15s',
};
