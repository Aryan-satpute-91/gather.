import React from 'react';
import AuthPage from '../features/auth/AuthPage.jsx';
import useSession from './useSession.js';
import useTheme from './useTheme.js';
import Workspace from './Workspace.jsx';

export default function App() {
  const appearance = useTheme();
  const { session, message, handleUnauthorized, startSession, signOut } = useSession();

  if (!session) return <AuthPage {...appearance} onSession={startSession} sessionMessage={message}/>;

  return (
    <Workspace
      key={session.user.id}
      session={session}
      {...appearance}
      onUnauthorized={handleUnauthorized}
      signOut={() => signOut()}
    />
  );
}
