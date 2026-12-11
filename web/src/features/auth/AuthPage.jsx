import React, { useState } from 'react';
import AppLink from '../../components/AppLink.jsx';
import Brand from '../../components/Brand.jsx';
import Icon from '../../components/Icon.jsx';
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
            <span className="eyebrow eyebrow-light"><Icon name="spark" size={14}/> YOUR NEXT GOOD STORY</span>
            <div className="story-headline">Make room<br/>for <em>something</em><br/>memorable.</div>
            <p>Thoughtful gatherings, loud rooms, and the people you came to meet.</p>
          </div>
          <div className="story-foot"><span>GOOD THINGS HAPPEN TOGETHER</span></div>
          <div className="story-orbit"/>
          <div className="story-orbit orbit-two"/>
          <div className="story-orbit orbit-three"/>
        </section>
        <section className="auth-panel">
          <div className="auth-mobile-brand"><Brand/></div>
          <div className="auth-card">
            <span className="eyebrow">A PLACE FOR YOUR PLANS</span>
            <h1>{registering ? 'Create an account' : 'Sign in'}</h1>
            <p className="auth-subtitle">
              {registering ? 'Create an account to find your next favorite thing.' : 'Sign in to pick up where you left off.'}
            </p>
            {DEMO_MODE && <p className="demo-mode-notice">Demo mode · Sign in with an existing account to browse the read-only preview.</p>}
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
                {busy ? 'One moment…' : registering ? 'Create account' : 'Sign in'}<Icon name="arrow" size={17}/>
              </button>
            </form>}
            {(!DEMO_MODE || registering) && <p className="switch-mode">
              {registering ? 'Already have an account?' : 'New around here?'}{' '}
              <AppLink to={alternatePath} aria-disabled={busy || undefined} onClick={(event) => { if (busy) event.preventDefault(); }}>
                {registering ? 'Sign in' : 'Create an account'}
              </AppLink>
            </p>}
            <div className="auth-note"><span className="tiny-dot"/> Your plans are personal and always yours.</div>
          </div>
        </section>
      </main>
      <SiteFooter theme={theme}/>
    </div>
  );
}
