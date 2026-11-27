import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../app/providers/AuthProvider';
import OtpInput from '../components/common/OtpInput';
import api, { apiError } from '../services/api';

const initialForm = { username: '', mobile: '', email: '', password: '', retype: '' };

function useCountdown() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = setTimeout(() => setSeconds(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  return [seconds, setSeconds];
}

export default function RegisterPage() {
  const [form, setForm] = useState(initialForm);
  const [otp, setOtp] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [message, setMessage] = useState({ text: '', error: false });
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState('register');
  const [countdown, setCountdown] = useCountdown();
  const { register, verifyRegistration } = useAuth();
  const navigate = useNavigate();

  const submitRegistration = async event => {
    event.preventDefault();
    setMessage({ text: '', error: false });
    if (form.password !== form.retype) {
      setMessage({ text: 'Passwords do not match.', error: true });
      return;
    }
    setLoading(true);
    try {
      const response = await register(form);
      setMaskedEmail(response.data.data.maskedEmail);
      setStep('verify');
      setCountdown(response.data.data.resendAfterSeconds || 60);
      setMessage({ text: 'Enter the verification code sent to your email.', error: false });
    } catch (error) {
      setMessage({ text: apiError(error), error: true });
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async event => {
    event.preventDefault();
    setMessage({ text: '', error: false });
    if (otp.length !== 6) {
      setMessage({ text: 'Enter the complete 6-digit code.', error: true });
      return;
    }
    setLoading(true);
    try {
      await verifyRegistration({ email: form.email, otp });
      navigate('/account', { replace: true });
    } catch (error) {
      setMessage({ text: apiError(error), error: true });
    } finally {
      setLoading(false);
    }
  };

  const resendCode = async () => {
    setMessage({ text: '', error: false });
    setLoading(true);
    try {
      const response = await api.post('/auth/register/resend', { email: form.email });
      setMaskedEmail(response.data.data.maskedEmail);
      setCountdown(response.data.data.resendAfterSeconds || 60);
      setMessage({ text: 'A new verification code has been sent.', error: false });
    } catch (error) {
      setMessage({ text: apiError(error), error: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-wrap" style={{ maxWidth: 460 }}>
      <div className="panel">
        <h1 style={{ textAlign: 'center' }}>Register</h1>
        {message.text && (
          <p role={message.error ? 'alert' : 'status'} style={{ color: message.error ? '#b00020' : '#008a38' }}>
            {message.text}
          </p>
        )}
        {step === 'register' ? (
          <form onSubmit={submitRegistration}>
            {Object.entries({
              username: 'Username',
              mobile: 'Mobile',
              email: 'Email',
              password: 'Password',
              retype: 'Retype Password',
            }).map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  className="input"
                  type={key === 'password' || key === 'retype' ? 'password' : key === 'email' ? 'email' : 'text'}
                  autoComplete={key === 'password' ? 'new-password' : undefined}
                  value={form[key]}
                  onChange={event => setForm({ ...form, [key]: event.target.value })}
                  required
                />
              </label>
            ))}
            <button className="primary-btn" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Sending code...' : 'Continue with email verification'}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode}>
            <p style={{ textAlign: 'center' }}>
              Enter the 6-digit code sent to <strong>{maskedEmail}</strong>.
            </p>
            <OtpInput value={otp} onChange={setOtp} disabled={loading} />
            <button className="primary-btn" style={{ width: '100%' }} disabled={loading || otp.length !== 6}>
              {loading ? 'Verifying...' : 'Verify and create account'}
            </button>
            <div style={{ textAlign: 'center', marginTop: 16 }}>
              {countdown > 0 ? (
                <span>Resend code in {countdown}s</span>
              ) : (
                <button type="button" className="secondary-btn" onClick={resendCode} disabled={loading}>
                  Resend code
                </button>
              )}
              {' '}
              <button
                type="button"
                className="secondary-btn"
                onClick={() => { setStep('register'); setMessage({ text: '', error: false }); }}
                disabled={loading}
              >
                Edit details
              </button>
            </div>
          </form>
        )}
        <p style={{ textAlign: 'center' }}>
          Already registered? <Link to="/login"><b>Login</b></Link>
        </p>
      </div>
    </main>
  );
}
