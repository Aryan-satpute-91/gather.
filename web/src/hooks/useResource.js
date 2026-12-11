import { useEffect, useReducer, useState } from 'react';
import { errorMessage } from '../services/client.js';

const EMPTY_LIST = [];
const INITIAL_STATE = { data: EMPTY_LIST, status: 'loading', error: '' };

export default function useResource(load, { enabled, onError }) {
  const [state, setState] = useState(INITIAL_STATE);
  const [revision, reload] = useReducer((value) => value + 1, 0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setState((current) => ({ ...current, status: 'loading', error: '' }));

    async function fetchResource() {
      try {
        const data = await load(controller.signal);
        if (!controller.signal.aborted) setState({ data, status: 'ready', error: '' });
      } catch (error) {
        if (controller.signal.aborted || onError(error)) return;
        setState((current) => ({ ...current, status: 'error', error: errorMessage(error) }));
      }
    }

    fetchResource();
    return () => controller.abort();
  }, [enabled, load, onError, revision]);

  return { ...state, reload };
}
