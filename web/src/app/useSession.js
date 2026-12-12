import { useCallback, useEffect, useState } from 'react';
import { readLocal, readSession, writeLocal, writeSession } from '../shared/storage.js';

const STORAGE_KEY = 'gather-session';

function isSession(value) {
  return typeof value?.token === 'string' && value.token.length > 0 &&
    ['id', 'name', 'role'].every((key) => typeof value?.user?.[key] === 'string');
}

function parseSession(raw) {
  try {
    const value = JSON.parse(raw);
    return isSession(value) ? value : null;
  } catch {
    return null;
  }
}

function savedSession() {
  return parseSession(readSession(STORAGE_KEY)) ?? parseSession(readLocal(STORAGE_KEY));
}

export default function useSession() {
  const [session, setSession] = useState(savedSession);
  const [sessionFeedback, setSessionFeedback] = useState(null);

  useEffect(() => {
    if (sessionFeedback?.type !== 'success') return;
    const timeout = setTimeout(() => setSessionFeedback(null), 4500);
    return () => clearTimeout(timeout);
  }, [sessionFeedback]);

  const signOut = useCallback((feedback = { type: 'success', message: 'You’ve signed out.' }) => {
    writeLocal(STORAGE_KEY, null);
    writeSession(STORAGE_KEY, null);
    setSessionFeedback(feedback);
    setSession(null);
  }, []);

  const handleUnauthorized = useCallback((error) => {
    if (error.status !== 401) return false;
    signOut({ type: 'error', message: 'Your session expired. Please sign in again.' });
    return true;
  }, [signOut]);

  function startSession(value, registering, remember = true) {
    if (!isSession(value)) throw new Error('The server returned an invalid session. Please try again.');
    const serialized = JSON.stringify(value);
    writeLocal(STORAGE_KEY, remember ? serialized : null);
    writeSession(STORAGE_KEY, remember ? null : serialized);
    setSessionFeedback({ type: 'success', message: registering ? 'Your account is ready.' : 'You’re signed in.' });
    setSession(value);
  }

  return { session, sessionFeedback, startSession, signOut, handleUnauthorized };
}
