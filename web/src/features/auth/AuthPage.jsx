import React, { useState } from 'react';
import Brand from '../../components/Brand.jsx';
import Icon from '../../components/Icon.jsx';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import useAction from '../../hooks/useAction.js';
import { authApi } from '../../services/api.js';

export default function AuthPage({ onSession, sessionMessage, theme, toggleTheme }) {
  const [registering, setRegistering] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const { busy, feedback, run, clearFeedback } = useAction();
  const change = (key) => (event) => setForm((value) => ({ ...value, [key]: event.target.value }));

  function submit(event) {
    event.preventDefault();
    const credentials = { email: form.email, password: form.password };
    run(async () => {
      const session = registering
        ? await authApi.register({ ...credentials, name: form.name })
        : await authApi.login(credentials);
      onSession(session);
    });
  }

  return (
    <main className={`auth-wrap theme-${theme}`} id="home">
      <div className="auth-theme-toggle"><ThemeToggle theme={theme} onToggle={toggleTheme}/></div>
      <section className="auth-story">
        <Brand inverse/>
        <div className="story-copy">
          <span className="eyebrow eyebrow-light"><Icon name="spark" size={14}/> YOUR NEXT GOOD STORY</span>
          <h1>Make room<br/>for <em>something</em><br/>memorable.</h1>
          <p>Thoughtful gatherings, loud rooms, and the people you came to meet.</p>
        </div>
        <div className="story-foot"><span>GOOD THINGS HAPPEN TOGETHER</span><span>01 — 04</span></div>
        <div className="story-orbit"/>
        <div className="story-orbit orbit-two"/>
        <div className="story-orbit orbit-three"/>
      </section>
      <section className="auth-panel">
        <div className="auth-mobile-brand"><Brand/></div>
        <div className="auth-card">
          <span className="eyebrow">A PLACE FOR YOUR PLANS</span>
          <h2>{registering ? 'Find your people.' : 'Welcome back.'}</h2>
          <p className="auth-subtitle">
            {registering ? 'Create an account to find your next favorite thing.' : 'Sign in to pick up where you left off.'}
          </p>
          <form onSubmit={submit} className="auth-form">
            {registering && (
              <label>Your name
                <input autoComplete="name" value={form.name} onChange={change('name')} placeholder="Alex Morgan" required minLength={2} maxLength={200}/>
              </label>
            )}
            <label>Email address
              <input type="email" autoComplete="email" value={form.email} onChange={change('email')} placeholder="you@example.com" required maxLength={254}/>
            </label>
            <label>Password
              <input type="password" autoComplete={registering ? 'new-password' : 'current-password'} value={form.password} onChange={change('password')} placeholder="At least 8 characters" required minLength={registering ? 8 : undefined} maxLength={1024}/>
            </label>
            {(feedback?.message || sessionMessage) && (
              <div className="alert" role="alert">{feedback?.message || sessionMessage}</div>
            )}
            <button className="button button-dark button-wide" disabled={busy}>
              {busy ? 'One moment…' : registering ? 'Create account' : 'Sign in'}<Icon name="arrow" size={17}/>
            </button>
          </form>
          <p className="switch-mode">
            {registering ? 'Already have an account?' : 'New around here?'}{' '}
            <button disabled={busy} onClick={() => { setRegistering(!registering); clearFeedback(); }}>
              {registering ? 'Sign in' : 'Create an account'}
            </button>
          </p>
          <div className="auth-note"><span className="tiny-dot"/> Your plans are personal and always yours.</div>
        </div>
      </section>
    </main>
  );
}
