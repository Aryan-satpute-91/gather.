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
  const [message, setMessage] = useState('');

  useEffect(() => {
    writeLocal(STORAGE_KEY, session ? JSON.stringify(session) : null);
  }, [session]);

  const signOut = useCallback((reason = '') => {
    setMessage(reason);
    setSession(null);
  }, []);

  const handleUnauthorized = useCallback((error) => {
    if (error.status !== 401) return false;
    signOut('Your session expired. Please sign in again.');
    return true;
  }, [signOut]);

  function startSession(value) {
    if (!isSession(value)) throw new Error('The server returned an invalid session. Please try again.');
    setMessage('');
    setSession(value);
  }

  return { session, message, startSession, signOut, handleUnauthorized };
}
