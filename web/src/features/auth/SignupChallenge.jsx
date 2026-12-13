import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TURNSTILE_SITE_KEY } from '../../config/env.js';

let loading;
const FLEXIBLE_MIN_WIDTH = 300;

function loadChallenge() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = () => window.turnstile ? resolve(window.turnstile) : reject();
      script.onerror = () => reject();
      document.head.append(script);
    }).catch(() => {
      loading = undefined;
      throw new Error('Couldn’t load signup verification.');
    });
  }
  return loading;
}

export default function SignupChallenge({ theme }) {
  const row = useRef(null);
  const container = useRef(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [size, setSize] = useState(null);

  useLayoutEffect(() => {
    const element = row.current;
    const updateSize = (width) => setSize(width >= FLEXIBLE_MIN_WIDTH ? 'flexible' : 'compact');
    updateSize(element.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => updateSize(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!size) return;

    let mounted = true;
    let provider;
    let widget;
    const element = container.current;
    loadChallenge().then((turnstile) => {
      if (!mounted) return;
      provider = turnstile;
      widget = provider.render(element, {
        sitekey: TURNSTILE_SITE_KEY,
        action: 'signup',
        size,
        theme,
        'error-callback': () => { if (mounted) setFailed(true); },
        callback: () => { if (mounted) setFailed(false); },
      });
    }).catch(() => { if (mounted) setFailed(true); });
    return () => {
      mounted = false;
      if (widget != null) provider.remove(widget);
    };
  }, [attempt, size, theme]);

  return (
    <div className="auth-signup-challenge" data-size={size} ref={row} aria-label="Signup verification" role="group">
      <div ref={container}/>
      {failed && <button className="button-secondary" type="button" onClick={() => {
        setFailed(false);
        setAttempt((value) => value + 1);
      }}>Retry verification</button>}
    </div>
  );
}
