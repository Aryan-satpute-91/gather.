import { useCallback, useEffect, useState } from 'react';
import { readLocal, writeLocal } from '../shared/storage.js';

const STORAGE_KEY = 'gather-session';

function isSession(value) {
  return typeof value?.token === 'string' && value.token.length > 0 &&
    ['id', 'name', 'role'].every((key) => typeof value?.user?.[key] === 'string');
}

function savedSession() {
  try {
    const value = JSON.parse(readLocal(STORAGE_KEY));
    return isSession(value) ? value : null;
  } catch {
    return null;
  }
}

export default function useSession() {
  const [session, setSession] = useState(savedSession);
  const [sessionFeedback, setSessionFeedback] = useState(null);

  useEffect(() => {
    writeLocal(STORAGE_KEY, session ? JSON.stringify(session) : null);
  }, [session]);

  useEffect(() => {
    if (sessionFeedback?.type !== 'success') return;
    const timeout = setTimeout(() => setSessionFeedback(null), 4500);
    return () => clearTimeout(timeout);
  }, [sessionFeedback]);

  const signOut = useCallback((feedback = { type: 'success', message: 'You’ve signed out.' }) => {
    setSessionFeedback(feedback);
    setSession(null);
  }, []);

  const handleUnauthorized = useCallback((error) => {
    if (error.status !== 401) return false;
    signOut({ type: 'error', message: 'Your session expired. Please sign in again.' });
    return true;
  }, [signOut]);

  function startSession(value, registering) {
    if (!isSession(value)) throw new Error('The server returned an invalid session. Please try again.');
    setSessionFeedback({ type: 'success', message: registering ? 'Your account is ready.' : 'You’re signed in.' });
    setSession(value);
  }

  return { session, sessionFeedback, startSession, signOut, handleUnauthorized };
}
