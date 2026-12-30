import React, { useEffect, useState } from 'react';
import { api, extractApiError } from './api.js';

export default function AccountPreview({
  mode,
  onNavigate,
  status,
  authNotice = '',
  onAuthenticated,
}) {
  const isLogin = mode === 'login';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    setError('');
    setFieldErrors({});
    setPassword('');
  }, [mode]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    setSubmitting(true);

    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const payload = isLogin
        ? { email: email.trim(), password }
        : { name: name.trim(), email: email.trim(), password };
      const { data } = await api.post(endpoint, payload);
      onAuthenticated(data.user);
    } catch (err) {
      const parsed = extractApiError(
        err,
        isLogin ? 'Could not log in. Please try again.' : 'Could not create your account.',
      );
      setError(parsed.message);
      setFieldErrors(parsed.details);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-layout">
      <aside className="brand-panel">
        <button type="button" className="brand brand-home" onClick={() => onNavigate('landing')}>
          <span className="brand-mark" aria-hidden="true">C</span> Contact-Flow
        </button>
        <div className="brand-copy">
          <div className="panel-label">FORM SUBMISSION WORKSPACE</div>
          <h2>Every message, in one place.</h2>
          <p>A workspace for collecting and reviewing website form submissions.</p>
          <div className="illustration" aria-hidden="true">
            <div className="sample-row"><span className="sample-icon">↗</span><span>Website form</span><span className="sample-dot" /></div>
            <div className="sample-row"><span className="sample-icon">↗</span><span>New submission</span><span className="sample-dot" /></div>
          </div>
        </div>
        <div className="panel-footer">Contact-Flow workspace</div>
      </aside>
      <section className="form-panel" aria-labelledby="page-title">
        <div className="form-content">
          <button type="button" className="mobile-brand brand brand-home" onClick={() => onNavigate('landing')}>
            <span className="brand-mark" aria-hidden="true">C</span> Contact-Flow
          </button>
          <div className="eyebrow">ACCOUNT</div>
          <h1 id="page-title">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
          <p className="intro">
            {isLogin
              ? 'Log in to access your Contact-Flow workspace.'
              : 'Create an account to manage your forms and submissions.'}
          </p>
          <div className="mode-switch" aria-label="Account screen">
            <button type="button" aria-pressed={isLogin} onClick={() => onNavigate('account', 'login')}>Log in</button>
            <button type="button" aria-pressed={!isLogin} onClick={() => onNavigate('account', 'register')}>Register</button>
          </div>
          {authNotice && !error && (
            <p className="account-notice" role="status">{authNotice}</p>
          )}
          {error && (
            <p className="form-error" role="alert">{error}</p>
          )}
          <form className="fields" key={mode} onSubmit={handleSubmit} noValidate>
            {!isLogin && (
              <label>
                Full name
                <input
                  type="text"
                  name="name"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your name"
                  maxLength={100}
                  aria-invalid={Boolean(fieldErrors.name)}
                />
                {fieldErrors.name && <span className="field-error" role="alert">{fieldErrors.name}</span>}
              </label>
            )}
            <label>
              Email address
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
                aria-invalid={Boolean(fieldErrors.email)}
              />
              {fieldErrors.email && <span className="field-error" role="alert">{fieldErrors.email}</span>}
            </label>
            <label>
              Password
              <input
                type="password"
                name="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={isLogin ? 'Enter your password' : 'At least 8 characters'}
                required
                aria-invalid={Boolean(fieldErrors.password)}
              />
              {fieldErrors.password && <span className="field-error" role="alert">{fieldErrors.password}</span>}
            </label>
            <button className="submit-preview submit-live" type="submit" disabled={submitting}>
              {submitting
                ? (isLogin ? 'Logging in…' : 'Creating account…')
                : (isLogin ? 'Log in' : 'Create account')}
            </button>
          </form>
          <div className="account-links">
            <button className="preview-link" type="button" onClick={() => onNavigate('landing')}>← Landing page</button>
          </div>
          <div className="api-status" role="status">Service status · {status}</div>
        </div>
      </section>
    </main>
  );
}

