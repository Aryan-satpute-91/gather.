import React, { useEffect } from 'react';
import AuthPage from '../features/auth/AuthPage.jsx';
import StatusPage from './StatusPage.jsx';
import LegalPage from '../features/account/LegalPage.jsx';
import { navigate, useLocation, usePageReveal } from './navigation.js';
import { PAGES, authPath, pageForPath, returnPath } from './routes.js';
import usePageMetadata from './usePageMetadata.js';
import useSession from './useSession.js';
import useTheme from './useTheme.js';
import Workspace from './Workspace.jsx';

export default function App() {
  const appearance = useTheme();
  const location = useLocation();
  const { session, sessionFeedback, handleUnauthorized, startSession, signOut, endSession } = useSession();
  const page = pageForPath(location.pathname);
  const signedOut = !session && PAGES[page].private;
  const authPage = page === 'signIn' || page === 'register';
  const destination = signedOut
    ? location.pathname + location.search + location.hash
    : returnPath(location);
  const restricted = session && PAGES[page].admin && session.user.role !== 'admin';
  const view = signedOut ? 'signIn' : restricted ? 'forbidden' : page;
  const redirect = signedOut
    ? authPath('signIn', destination)
    : session && authPage ? destination : '';

  usePageMetadata(view, appearance.theme);
  usePageReveal(view === 'signIn' || view === 'register' ? 'auth' : view);
  useEffect(() => {
    if (redirect) navigate(redirect, { replace: true });
  }, [redirect]);

  if (view === 'notFound' || view === 'forbidden') {
    return <StatusPage page={view} user={session?.user} {...appearance} signOut={() => signOut()}/>;
  }

  if (view === 'privacy' || view === 'terms') {
    return <LegalPage page={view} user={session?.user} {...appearance}/>;
  }

  if (!session || authPage) {
    return (
      <AuthPage
        {...appearance}
        registering={view === 'register'}
        signInPath={authPath('signIn', destination)}
        signUpPath={authPath('register', destination)}
        onSession={startSession}
        sessionFeedback={sessionFeedback}
      />
    );
  }

  return (
    <Workspace
      key={session.user.id}
      session={session}
      {...appearance}
      page={page}
      hash={location.hash}
      sessionFeedback={sessionFeedback}
      onUnauthorized={handleUnauthorized}
      onAccountDeleted={() => {
        endSession({ type: 'success', message: 'Your account was deleted.' });
        navigate(PAGES.signIn.path, { replace: true });
      }}
      signOut={() => signOut()}
    />
  );
}
