import React, { useState } from 'react';
import AppLink from '../../components/AppLink.jsx';
import Brand from '../../components/Brand.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import { DEMO_MODE } from '../../config/env.js';
import useAction from '../../hooks/useAction.js';
import { authApi } from '../../services/api.js';

export default function AuthPage({ onSession, sessionFeedback, registering, alternatePath, theme, toggleTheme }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const { busy, feedback, run } = useAction();
  const message = feedback ?? sessionFeedback;
  const change = (key) => (event) => setForm((value) => ({ ...value, [key]: event.target.value }));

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

  return (
    <div className={`auth-shell theme-${theme}`}>
      <main className={`auth-wrap theme-${theme}`} id="main-content">
        <div className="auth-theme-toggle"><ThemeToggle theme={theme} onToggle={toggleTheme}/></div>
        <section className="auth-story">
          <Brand inverse/>
          <div className="story-copy">
            <div className="story-headline">Find events and book tickets.</div>
            <p>Browse concerts and workshops, then find your tickets in My bookings.</p>
          </div>
        </section>
        <section className="auth-panel">
          <div className="auth-mobile-brand"><Brand/></div>
          <div className="auth-card">
            <h1>{registering ? 'Create an account' : 'Sign in'}</h1>
            <p className="auth-subtitle">
              {registering ? 'Create an account to book tickets.' : 'Sign in to book tickets or view your bookings.'}
            </p>
            {DEMO_MODE && <p className="demo-mode-notice">Sign in with an existing account to browse the read-only demo.</p>}
            {(!DEMO_MODE || !registering) && <form onSubmit={submit} className="auth-form">
              {registering && (
                <label>Your name
                  <input autoComplete="name" value={form.name} onChange={change('name')} required minLength={2} maxLength={200}/>
                </label>
              )}
              <label>Email address
                <input type="email" autoComplete="email" value={form.email} onChange={change('email')} required maxLength={254}/>
              </label>
              <label>Password
                <input type="password" autoComplete={registering ? 'new-password' : 'current-password'} value={form.password} onChange={change('password')} required minLength={registering ? 8 : undefined} maxLength={1024} aria-describedby={registering ? 'password-help' : undefined}/>
                {registering && <span className="field-hint" id="password-help">Use at least 8 characters.</span>}
              </label>
              {message && (
                <div className={message.type === 'error' ? 'alert' : 'alert alert-success'} role={message.type === 'error' ? 'alert' : 'status'}>
                  {message.message}
                </div>
              )}
              <button className="button button-dark button-wide" disabled={busy}>
                {busy ? (registering ? 'Creating account…' : 'Signing in…') : registering ? 'Create account' : 'Sign in'}
              </button>
            </form>}
            {(!DEMO_MODE || registering) && <p className="switch-mode">
              {registering ? 'Already have an account?' : 'Need an account?'}{' '}
              <AppLink to={alternatePath} aria-disabled={busy || undefined} onClick={(event) => { if (busy) event.preventDefault(); }}>
                {registering ? 'Sign in' : 'Create an account'}
              </AppLink>
            </p>}
          </div>
        </section>
      </main>
      <SiteFooter theme={theme}/>
    </div>
  );
}
