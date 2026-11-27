import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import OtpInput from '../components/common/OtpInput';
import api, { apiError } from '../services/api';
import './ForgotPasswordPage.css';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [retype, setRetype] = useState('');
  const [step, setStep] = useState('email');
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ text: '', error: false });

  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = setTimeout(() => setSeconds(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const showError = error => setMessage({ text: apiError(error), error: true });
  const startReset = async event => {
    event.preventDefault();
    setBusy(true);
    setMessage({ text: '', error: false });
    try {
      await api.post('/auth/password/forgot', { email });
      setStep('otp');
      setSeconds(60);
      setMessage({
        text: 'If an active account exists for that email, a verification code has been sent.',
        error: false,
      });
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setBusy(true);
    setMessage({ text: '', error: false });
    try {
      await api.post('/auth/password/forgot/resend', { email });
      setSeconds(60);
      setMessage({
        text: 'If an active account exists for that email, a verification code has been sent.',
        error: false,
      });
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  const verify = async event => {
    event.preventDefault();
    setBusy(true);
    setMessage({ text: '', error: false });
    try {
      const response = await api.post('/auth/password/forgot/verify', { email, otp });
      setResetToken(response.data.data.resetToken);
      setStep('password');
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  const updatePassword = async event => {
    event.preventDefault();
    if (password !== retype) {
      setMessage({ text: 'Passwords do not match.', error: true });
      return;
    }
    setBusy(true);
    setMessage({ text: '', error: false });
    try {
      await api.post('/auth/password/reset', { email, resetToken, password, retype });
      setStep('complete');
      setMessage({ text: 'Your password has been reset. You can now log in.', error: false });
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page-wrap" style={{ maxWidth: 460 }}>
      <div className="panel">
        <h1 style={{ textAlign: 'center' }}>Forgot password</h1>
        {message.text && (
          <p role={message.error ? 'alert' : 'status'} style={{ color: message.error ? '#b00020' : '#008a38' }}>
            {message.text}
          </p>
        )}
        {step === 'email' && (
          <form onSubmit={startReset}>
            <label>
              Email
              <input className="input" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required />
            </label>
            <button className="primary-btn" style={{ width: '100%' }} disabled={busy}>
              {busy ? 'Sending...' : 'Send verification code'}
            </button>
          </form>
        )}
        {step === 'otp' && (
          <form onSubmit={verify}>
            <p>Enter the 6-digit code sent to <strong>{email}</strong>.</p>
            <OtpInput value={otp} onChange={setOtp} disabled={busy} />
            <button className="primary-btn" style={{ width: '100%' }} disabled={busy || otp.length !== 6}>
              {busy ? 'Verifying...' : 'Verify code'}
            </button>
            <div style={{ textAlign: 'center', marginTop: 16 }}>
              {seconds > 0 ? (
                <span>Resend code in {seconds}s</span>
              ) : (
                <button type="button" className="secondary-btn" onClick={resend} disabled={busy}>
                  Resend code
                </button>
              )}
            </div>
          </form>
        )}
        {step === 'password' && (
          <form onSubmit={updatePassword}>
            <label>
              New password
              <input className="input" type="password" autoComplete="new-password" minLength={8} maxLength={72} value={password} onChange={event => setPassword(event.target.value)} required />
            </label>
            <label>
              Confirm new password
              <input className="input" type="password" autoComplete="new-password" minLength={8} maxLength={72} value={retype} onChange={event => setRetype(event.target.value)} required />
            </label>
            <button className="primary-btn" style={{ width: '100%' }} disabled={busy}>
              {busy ? 'Saving...' : 'Reset password'}
            </button>
          </form>
        )}
        {step === 'complete' && <p>Password reset is complete.</p>}
        <p style={{ textAlign: 'center' }}><Link to="/login"><b>Back to login</b></Link></p>
      </div>
    </main>
  );
}
