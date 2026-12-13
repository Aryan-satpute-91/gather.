import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../services/client.js';

export default function useAction(onError) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const pending = useRef(false);
  const clearFeedback = useCallback(() => setFeedback(null), []);

  useEffect(() => {
    if (feedback?.type !== 'success') return;
    const timeout = setTimeout(() => setFeedback(null), 3500);
    return () => clearTimeout(timeout);
  }, [feedback]);

  async function run(action, successMessage, handleActionError) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      await action();
      if (successMessage) setFeedback({ type: 'success', message: successMessage });
      return true;
    } catch (error) {
      if (!handleActionError?.(error) && !onError?.(error)) {
        setFeedback({ type: 'error', message: errorMessage(error) });
      }
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return { busy, feedback, run, clearFeedback };
}
