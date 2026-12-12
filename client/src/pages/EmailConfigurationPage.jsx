import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { apiError } from '../services/api';
import AdminDashboardTabs from '../components/admin/AdminDashboardTabs';
import './EmailConfigurationPage.css';

const defaultConfiguration = {
  emailProvider: 'nodemailer',
  provider: 'gmail',
  senderName: 'Kapil-Matka',
  senderEmail: '',
  smtpUsername: '',
  smtpHost: 'smtp.gmail.com',
  smtpPort: 465,
  enabled: false,
  smtpPasswordConfigured: false,
  resendApiKeyConfigured: false,
  smtpVerifiedAt: null,
  connectionVerifiedAt: null,
  senderVerifiedAt: null,
};

function Status({ label, verified }) {
  return (
    <span className={verified ? 'email-status email-status--good' : 'email-status email-status--pending'}>
      {label}: {verified ? 'Verified' : 'Not verified'}
    </span>
  );
}

export default function EmailConfigurationPage() {
  const [configuration, setConfiguration] = useState(defaultConfiguration);
  const [smtpPassword, setSmtpPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ text: '', error: false });
  const isResend = configuration.emailProvider === 'resend';
  const providerReady = isResend
    ? configuration.resendApiKeyConfigured && Boolean(configuration.senderEmail)
    : configuration.smtpPasswordConfigured;

  useEffect(() => {
    let active = true;
    api.get('/admin/email-configuration')
      .then(response => {
        if (active) setConfiguration({ ...defaultConfiguration, ...response.data.data.configuration });
      })
      .catch(error => {
        if (active) setMessage({ text: apiError(error), error: true });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const runAction = async (action, successMessage) => {
    setBusy(true);
    setMessage({ text: '', error: false });
    try {
      const response = await action();
      if (response?.data?.data?.configuration) {
        setConfiguration(current => ({
          ...current,
          ...response.data.data.configuration,
        }));
      }
      setMessage({
        text: response?.data?.message || successMessage,
        error: false,
      });
      return response;
    } catch (error) {
      setMessage({ text: apiError(error), error: true });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const saveConfiguration = async event => {
    event.preventDefault();
    const response = await runAction(
      () => api.put('/admin/email-configuration', {
        provider: configuration.provider,
        senderName: configuration.senderName,
        senderEmail: configuration.senderEmail,
        ...(configuration.emailProvider === 'nodemailer' ? {
          smtpUsername: configuration.smtpUsername,
          smtpPassword,
          smtpHost: configuration.smtpHost,
          smtpPort: Number(configuration.smtpPort),
        } : {}),
        enabled: configuration.enabled,
      }),
      'Email configuration saved.',
    );
    if (response) {
      setSmtpPassword('');
      setConfiguration(current => ({
        ...current,
        ...response.data.data.configuration,
      }));
    }
  };

  const startSenderVerification = async () => {
    const response = await runAction(
      () => api.post('/admin/email-configuration/verify-sender'),
      'Sender verification code sent.',
    );
    if (response) setVerificationCode('');
  };

  const confirmSenderVerification = async event => {
    event.preventDefault();
    const response = await runAction(
      () => api.post('/admin/email-configuration/verify-sender/confirm', {
        code: verificationCode,
      }),
      'Sender email verified.',
    );
    if (response) setVerificationCode('');
  };

  const verifyProviderConnection = () => runAction(
    () => api.post('/admin/email-configuration/verify-smtp'),
    isResend ? 'Resend API and sender domain verified.' : 'Gmail SMTP connection verified.',
  );

  const testEmail = () => runAction(
    () => api.post('/admin/email-configuration/test'),
    'Test email sent.',
  );

  return (
    <main className="page-wrap email-configuration-page">
      <AdminDashboardTabs isSuperadmin activeTab="email" />
      <div className="email-configuration-heading">
        <div>
          <h1>Email Configuration</h1>
          <p>Email delivery provider: {isResend ? 'Resend API' : 'Gmail SMTP'}.</p>
        </div>
        <Link className="secondary-btn" to="/admin">Back to dashboard</Link>
      </div>

      {message.text && (
        <div className={`panel ${message.error ? 'error-text' : ''}`} role={message.error ? 'alert' : 'status'}>
          {message.text}
        </div>
      )}

      {loading ? <div className="panel">Loading email configuration...</div> : (
        <>
          <section className="panel">
            <h2>Service status</h2>
            <div className="email-configuration-status">
              <Status label={isResend ? 'Resend API and sender domain' : 'Gmail SMTP connection'} verified={Boolean(configuration.connectionVerifiedAt ?? configuration.smtpVerifiedAt)} />
              <Status label="Sender email ownership" verified={Boolean(configuration.senderVerifiedAt)} />
              <span className={`email-status ${configuration.enabled ? 'email-status--good' : 'email-status--pending'}`}>
                Service: {configuration.enabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>
          </section>

          <section className="panel">
            <h2>{configuration.emailProvider === 'resend' ? 'Sender settings' : 'SMTP settings'}</h2>
            <form className="email-configuration-form" onSubmit={saveConfiguration}>
              {configuration.emailProvider === 'nodemailer' && <label>
                SMTP Provider
                <select
                  className="input"
                  value={configuration.provider}
                  onChange={event => setConfiguration({ ...configuration, provider: event.target.value })}
                >
                  <option value="gmail">Gmail</option>
                </select>
              </label>}
              <label>
                Sender Name
                <input className="input" value={configuration.senderName} onChange={event => setConfiguration({ ...configuration, senderName: event.target.value })} maxLength={100} required />
              </label>
              <label>
                Sender Email
                <input className="input" type="email" autoComplete="email" value={configuration.senderEmail} onChange={event => setConfiguration({ ...configuration, senderEmail: event.target.value })} required />
              </label>
              {configuration.emailProvider === 'nodemailer' && <><label>
                SMTP Username (Gmail account)
                <input className="input" type="email" autoComplete="username" value={configuration.smtpUsername} onChange={event => setConfiguration({ ...configuration, smtpUsername: event.target.value })} required />
              </label>
              <label>
                SMTP App Password
                <input
                  className="input"
                  type="password"
                  autoComplete="new-password"
                  placeholder={configuration.smtpPasswordConfigured ? 'Saved securely; leave blank to keep it' : 'Enter Gmail App Password'}
                  value={smtpPassword}
                  onChange={event => setSmtpPassword(event.target.value)}
                  maxLength={256}
                  required={!configuration.smtpPasswordConfigured}
                />
              </label>
              <label>
                SMTP Host
                <input className="input" value={configuration.smtpHost} onChange={event => setConfiguration({ ...configuration, smtpHost: event.target.value })} required />
              </label>
              <label>
                SMTP Port
                <input className="input" type="number" min="465" max="587" value={configuration.smtpPort} onChange={event => setConfiguration({ ...configuration, smtpPort: event.target.value })} required />
              </label></>}
              <label className="email-configuration-enable">
                <input type="checkbox" checked={configuration.enabled} onChange={event => setConfiguration({ ...configuration, enabled: event.target.checked })} />
                Enable Email Service
              </label>
              <p className="email-configuration-note">
                {isResend
                  ? configuration.resendApiKeyConfigured
                    ? 'Resend uses RESEND_API_KEY from the server environment and this saved Sender Email. If RESEND_FROM_EMAIL is set, it must match.'
                    : 'Set RESEND_API_KEY in the server environment before verifying or sending email. The saved Sender Email is used unless RESEND_FROM_EMAIL is set.'
                  : 'Gmail requires the sender email to match the SMTP username. Use a Google App Password, not your Gmail account password; spaces in the pasted App Password are ignored.'}
              </p>
              <button className="primary-btn" type="submit" disabled={busy}>
                {busy ? 'Saving...' : 'Save Configuration'}
              </button>
            </form>
          </section>

          <section className="panel">
            <h2>Verify and test</h2>
            <p>Test messages are sent to the email address on your Superadmin account.</p>
            <div className="email-configuration-actions">
              <button className="secondary-btn" type="button" onClick={verifyProviderConnection} disabled={busy || !providerReady}>
                {isResend ? 'Verify Resend API & Domain' : 'Verify Gmail SMTP'}
              </button>
              <button className="secondary-btn" type="button" onClick={testEmail} disabled={busy || !providerReady}>
                Test Email
              </button>
              <button className="secondary-btn" type="button" onClick={startSenderVerification} disabled={busy || !providerReady || Boolean(configuration.senderVerifiedAt)}>
                {configuration.senderVerifiedAt ? 'Sender Email Verified' : 'Verify Sender Email'}
              </button>
            </div>
            {!configuration.senderVerifiedAt && (
              <form className="email-sender-code" onSubmit={confirmSenderVerification}>
                <label>
                  Sender verification code
                  <input className="input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={verificationCode} onChange={event => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required />
                </label>
                <button className="primary-btn" type="submit" disabled={busy || verificationCode.length !== 6}>
                  Confirm Sender Email
                </button>
              </form>
            )}
          </section>
        </>
      )}
    </main>
  );
}
