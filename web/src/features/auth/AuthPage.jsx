import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import AppLink from '../../components/AppLink.jsx';
import Brand from '../../components/Brand.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import { DEMO_MODE } from '../../config/env.js';
import useAction from '../../hooks/useAction.js';
import { authApi } from '../../services/api.js';
import AuthTicketStage from './AuthTicketStage.jsx';

export default function AuthPage({ onSession, sessionFeedback, registering, alternatePath, theme, toggleTheme }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [passwordVisible, setPasswordVisible] = useState(false);
  const { busy, feedback, run } = useAction();
  const dark = theme === 'dark';
  const showModeSwitch = !DEMO_MODE || registering;
  const message = feedback ?? sessionFeedback;
  const change = (key) => (event) => setForm((value) => ({ ...value, [key]: event.target.value }));
  const heading = registering ? (dark ? 'Create account' : 'Create an account') : 'Sign in';
  const registrationLabel = dark ? 'Full name' : 'Your name';

  function submit(event) {
    event.preventDefault();
    const credentials = { email: form.email, password: form.password };
    run(async () => {
      const session = registering
        ? await authApi.register({ ...credentials, name: form.name })
        : await authApi.login(credentials);
      onSession(session, registering);
    });
  }

  const alternateLabel = registering ? 'Sign in' : 'Sign up';
  const modeLinkProps = {
    to: alternatePath,
    'aria-disabled': busy || undefined,
    onClick: (event) => { if (busy) event.preventDefault(); },
  };
  const passwordInput = (
    <input id="auth-password" type={dark && passwordVisible ? 'text' : 'password'}
      autoComplete={registering ? 'new-password' : 'current-password'}
      value={form.password} onChange={change('password')} required minLength={registering ? 8 : undefined}
      maxLength={1024} aria-describedby={registering ? 'password-help' : undefined}/>
  );
  const passwordHint = registering && <span className="field-hint" id="password-help">Use at least 8 characters.</span>;

  return (
    <div className={`auth-shell theme-${theme}`}>
      <main className={`auth-wrap theme-${theme}${dark ? ' dark-auth' : ''}`} id="main-content">
        <div className="auth-theme-toggle"><ThemeToggle theme={theme} onToggle={toggleTheme} compact={dark}/></div>
        {!dark && <section className="auth-story">
          <Brand inverse/>
          <div className="story-copy">
            <div className="story-headline">Find events and book tickets.</div>
            <p>Browse concerts and workshops, then find your tickets in My bookings.</p>
          </div>
        </section>}
        <section className="auth-panel">
          <div className="auth-mobile-brand"><Brand/></div>
          <div className="auth-card">
            {dark && showModeSwitch && (
              <nav className="dark-auth-modes" aria-label="Account access">
                {!registering && <span aria-current="page">Sign in</span>}
                <AppLink {...modeLinkProps}>{alternateLabel}</AppLink>
                {registering && <span aria-current="page">Sign up</span>}
              </nav>
            )}
            <h1>{heading}</h1>
            <p className="auth-subtitle">
              {registering
                ? dark ? 'Join Gather to explore events and book tickets.' : 'Create an account to book tickets.'
                : 'Sign in to book tickets or view your bookings.'}
            </p>
            {DEMO_MODE && <p className="demo-mode-notice">Sign in with an existing account to browse the read-only demo.</p>}
            {(!DEMO_MODE || !registering) && <form onSubmit={submit} className="auth-form">
              {registering && (
                <label>{registrationLabel}
                  <input autoComplete="name" value={form.name} onChange={change('name')} required minLength={2} maxLength={200}/>
                </label>
              )}
              <label>Email address
                <input type="email" autoComplete="email" value={form.email} onChange={change('email')} required
                  maxLength={254} placeholder={dark ? 'name@example.com' : undefined}/>
              </label>
              {dark ? (
                <div className="dark-auth-password">
                  <div className="dark-auth-password-label">
                    <label htmlFor="auth-password">Password</label>
                    {passwordHint}
                  </div>
                  <div className="dark-auth-password-input">
                    {passwordInput}
                    <button type="button" aria-controls="auth-password"
                      aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                      onClick={() => setPasswordVisible((visible) => !visible)}>
                      {passwordVisible ? <EyeOff size={18} aria-hidden="true"/> : <Eye size={18} aria-hidden="true"/>}
                    </button>
                  </div>
                </div>
              ) : <label>Password{passwordInput}{passwordHint}</label>}
              {message && (
                <div className={message.type === 'error' ? 'alert' : 'alert alert-success'} role={message.type === 'error' ? 'alert' : 'status'}>
                  {message.message}
                </div>
              )}
              <button className="button button-dark button-wide" disabled={busy}>
                {busy ? (registering ? 'Creating account…' : 'Signing in…') : registering ? 'Create account' : 'Sign in'}
              </button>
            </form>}
            {!dark && showModeSwitch && <p className="switch-mode">
              {registering ? 'Already have an account?' : 'Need an account?'}{' '}
              <AppLink {...modeLinkProps}>
                {registering ? 'Sign in' : 'Create an account'}
              </AppLink>
            </p>}
          </div>
        </section>
        {dark && <AuthTicketStage registering={registering}/>}
      </main>
      <SiteFooter theme={theme} id={dark ? 'auth-page-footer' : undefined}/>
    </div>
  );
}
