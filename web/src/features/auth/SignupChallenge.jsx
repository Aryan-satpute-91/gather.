import React, { useEffect, useRef, useState } from 'react';
import { TURNSTILE_SITE_KEY } from '../../config/env.js';

let loading;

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

export default function SignupChallenge() {
  const container = useRef(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let mounted = true;
    let provider;
    let widget;
    loadChallenge().then((turnstile) => {
      if (!mounted) return;
      provider = turnstile;
      widget = provider.render(container.current, {
        sitekey: TURNSTILE_SITE_KEY,
        action: 'signup',
        size: window.matchMedia('(max-width: 420px)').matches ? 'compact' : 'flexible',
        'error-callback': () => { if (mounted) setFailed(true); },
        callback: () => { if (mounted) setFailed(false); },
      });
    }).catch(() => { if (mounted) setFailed(true); });
    return () => {
      mounted = false;
      if (widget != null) provider.remove(widget);
    };
  }, [attempt]);

  return (
    <div aria-label="Signup verification" role="group">
      <div ref={container}/>
      {failed && <button className="button-secondary" type="button" onClick={() => {
        setFailed(false);
        setAttempt((value) => value + 1);
      }}>Retry verification</button>}
    </div>
  );
}
