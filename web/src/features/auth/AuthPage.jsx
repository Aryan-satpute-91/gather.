import React, { useLayoutEffect, useRef, useState } from 'react';
import { PAGES } from '../../app/routes.js';
import AppLink from '../../components/AppLink.jsx';
import Brand from '../../components/Brand.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import AuthForm from '../../components/ui/AuthForm.jsx';
import { DEMO_MODE, TURNSTILE_SITE_KEY } from '../../config/env.js';
import useAction from '../../hooks/useAction.js';
import { authApi } from '../../services/api.js';
import AuthTicketStage from './AuthTicketStage.jsx';
import SignupChallenge from './SignupChallenge.jsx';

export default function AuthPage({ onSession, sessionFeedback, registering, signInPath, signUpPath, theme, toggleTheme }) {
  const { busy, feedback, run, clearFeedback } = useAction();
  const formPanel = useRef(null);
  const previousMode = useRef(registering);
  const [challengeAttempt, setChallengeAttempt] = useState(0);
  const dark = theme === 'dark';
  const showModeSwitch = !DEMO_MODE || registering;
  const heading = registering ? 'Create account' : 'Sign in';

  useLayoutEffect(() => {
    if (previousMode.current === registering) return;
    previousMode.current = registering;
    clearFeedback();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const transition = formPanel.current?.animate?.(
      [{ opacity: .72, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }],
      { duration: 480, easing: 'cubic-bezier(.38, .05, .26, 1)' },
    );
    return () => transition?.cancel();
  }, [registering, clearFeedback]);

  function submit({ email, password, name, remember, challengeToken }) {
    const credentials = { email, password };
    run(async () => {
      if (registering && TURNSTILE_SITE_KEY && !challengeToken) {
        throw new Error('Complete the verification before creating an account.');
      }
      let session;
      if (registering) {
        try {
          session = await authApi.register({ ...credentials, name, challengeToken });
        } finally {
          if (TURNSTILE_SITE_KEY) setChallengeAttempt((value) => value + 1);
        }
      } else {
        session = await authApi.login(credentials);
      }
      onSession(session, registering, remember);
    });
  }

  function switchMode(event) {
    if (busy || event.currentTarget.hasAttribute('aria-current')) event.preventDefault();
  }

  return (
    <div className={`auth-shell theme-${theme}`}>
      <main className={`auth-wrap theme-${theme} ${dark ? 'dark-auth' : 'bright-auth'}`} id="main-content">
        <div className="auth-theme-toggle"><ThemeToggle theme={theme} onToggle={toggleTheme}/></div>
        <section className="auth-panel">
          <div className="auth-mobile-brand"><Brand/></div>
          <div className="auth-card">
            {showModeSwitch && (
              <nav className="auth-modes" aria-label="Account access" data-registering={registering}>
                <AppLink to={signInPath} aria-current={!registering ? 'page' : undefined}
                  aria-disabled={busy || undefined} onClick={switchMode} preserveScroll>Sign in</AppLink>
                {!DEMO_MODE && (
                  <AppLink to={signUpPath} aria-current={registering ? 'page' : undefined}
                    aria-disabled={busy || undefined} onClick={switchMode} preserveScroll>Sign up</AppLink>
                )}
              </nav>
            )}
            <div className="auth-mode-panel" ref={formPanel}>
              <h1 id="auth-heading">{heading}</h1>
              <p className="auth-subtitle">
                {registering
                  ? 'Join Gather to explore events and book tickets.'
                  : 'Sign in to book tickets or view your bookings.'}
              </p>
              {DEMO_MODE && <p className="demo-mode-notice">Sign in with an existing account to browse the read-only demo.</p>}
              {(!DEMO_MODE || !registering) && (
                <AuthForm key={registering ? 'register' : 'signIn'} registering={registering} busy={busy}
                  message={feedback ?? sessionFeedback} onSubmit={submit} onEdit={clearFeedback}
                  challenge={registering && TURNSTILE_SITE_KEY ? <SignupChallenge key={challengeAttempt} theme={theme}/> : null}/>
              )}
              {registering && !DEMO_MODE && (
                <p className="signup-policy-links">
                  <AppLink to={PAGES.privacy.path}>Privacy</AppLink>
                  <AppLink to={PAGES.terms.path}>Terms</AppLink>
                </p>
              )}
            </div>
          </div>
        </section>
        <AuthTicketStage key={theme} dark={dark}/>
      </main>
      <SiteFooter theme={theme}/>
    </div>
  );
}
