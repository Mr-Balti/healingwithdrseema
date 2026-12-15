import { useState } from 'react';
import { authService } from '../services/authService.js';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ loading: false, error: '', ok: '' });
  const submit = async (e) => {
    e.preventDefault();
    setState({ loading: true, error: '', ok: '' });
    try { const r = await authService.forgotPassword({ email }); setState({ loading: false, error: '', ok: r.message }); }
    catch (err) { setState({ loading: false, error: err.message, ok: '' }); }
  };
  return (
    <form className="form-card form-narrow" onSubmit={submit}>
      <h1 style={{ fontSize: '2rem' }}>Reset your password</h1>
      <ErrorMessage>{state.error}</ErrorMessage>
      <ErrorMessage tone="ok">{state.ok}</ErrorMessage>
      <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
      <Button type="submit" loading={state.loading}>Send reset link</Button>
      <p className="hint" style={{ marginTop: '1rem' }}>If the email does not arrive in a few minutes, check your spam folder or contact the clinic on WhatsApp.</p>
    </form>
  );
}
