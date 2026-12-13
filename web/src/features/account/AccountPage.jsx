import React, { useState } from 'react';
import PageTitle from '../../components/PageTitle.jsx';
import { DEMO_MODE } from '../../config/env.js';
import useAction from '../../hooks/useAction.js';
import { authApi } from '../../services/api.js';

export default function AccountPage({ session, onDeleted, onUnauthorized }) {
  const [password, setPassword] = useState('');
  const { busy, feedback, run, clearFeedback } = useAction(onUnauthorized);

  function remove(event) {
    event.preventDefault();
    run(async () => {
      await authApi.deleteAccount(session.token, password);
      onDeleted();
    });
  }

  return (
    <section className="page-section account-page">
      <PageTitle title="Account" description={session.user.email}/>
      {DEMO_MODE ? <p className="demo-mode-notice">This demo is read-only.</p> : (
        <details className="account-delete">
          <summary>Delete account</summary>
          <p>Deleting your account permanently removes your profile and booking history. It releases seats from your upcoming bookings.</p>
          <form className="grid gap-3" onSubmit={remove}>
            <label htmlFor="delete-account-password">Current password</label>
            <input id="delete-account-password" type="password" autoComplete="current-password" required maxLength={1024}
              value={password} disabled={busy} onChange={(event) => { setPassword(event.target.value); clearFeedback(); }}/>
            {feedback && <p className="booking-problem" role="alert">{feedback.message}</p>}
            <button className="button-danger justify-self-start" type="submit" disabled={busy}>
              {busy ? 'Deleting account…' : 'Permanently delete my account'}
            </button>
          </form>
        </details>
      )}
    </section>
  );
}
