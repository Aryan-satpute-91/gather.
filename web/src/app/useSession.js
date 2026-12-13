import { useCallback, useEffect, useRef, useState } from 'react';
import { authApi } from '../services/api.js';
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
  const activeSession = useRef(session);
  const [sessionFeedback, setSessionFeedback] = useState(null);
  const revoking = useRef(false);

  useEffect(() => {
    if (sessionFeedback?.type !== 'success') return;
    const timeout = setTimeout(() => setSessionFeedback(null), 4500);
    return () => clearTimeout(timeout);
  }, [sessionFeedback]);

  const endSession = useCallback((feedback) => {
    writeLocal(STORAGE_KEY, null);
    writeSession(STORAGE_KEY, null);
    setSessionFeedback(feedback);
    activeSession.current = null;
    setSession(null);
  }, []);

  const signOut = useCallback(async () => {
    if (!session || revoking.current) return;
    revoking.current = true;
    try {
      await authApi.logout(session.token);
    } catch (error) {
      if (error.status !== 401) {
        if (activeSession.current?.token === session.token) {
          setSessionFeedback({ type: 'error', message: 'Couldn’t sign out. Please try again.' });
        }
        return;
      }
    } finally {
      revoking.current = false;
    }
    if (activeSession.current?.token === session.token) endSession({ type: 'success', message: 'You’ve signed out.' });
  }, [session, endSession]);

  const handleUnauthorized = useCallback((error) => {
    if (error.status !== 401) return false;
    if (activeSession.current?.token === session?.token) {
      endSession({ type: 'error', message: 'Your session expired. Please sign in again.' });
    }
    return true;
  }, [endSession, session?.token]);

  function startSession(value, registering, remember = true) {
    if (!isSession(value)) throw new Error('The server returned an invalid session. Please try again.');
    const serialized = JSON.stringify(value);
    writeLocal(STORAGE_KEY, remember ? serialized : null);
    writeSession(STORAGE_KEY, remember ? null : serialized);
    setSessionFeedback({ type: 'success', message: registering ? 'Your account is ready.' : 'You’re signed in.' });
    activeSession.current = value;
    setSession(value);
  }

  return { session, sessionFeedback, startSession, signOut, endSession, handleUnauthorized };
}
