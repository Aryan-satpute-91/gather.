import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';

function subscribe(onChange) {
  window.addEventListener('popstate', onChange);
  window.addEventListener('hashchange', onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener('hashchange', onChange);
  };
}

const getLocation = () => window.location.href;

function anchorTarget(hash) {
  try {
    return hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
  } catch {
    return null;
  }
}

export function useLocation() {
  return new URL(useSyncExternalStore(subscribe, getLocation));
}

export function usePageReveal(view) {
  const previousView = useRef(view);

  useLayoutEffect(() => {
    const changed = previousView.current !== view;
    previousView.current = view;
    if (!changed || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const content = document.getElementById('main-content');
    const reveal = content?.animate?.(
      [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }],
      { duration: 380, easing: 'cubic-bezier(.22, .75, .25, 1)' },
    );
    return () => reveal?.cancel();
  }, [view]);
}

export function navigate(path, { replace = false, preserveScroll = false } = {}) {
  const destination = new URL(path, window.location.href);
  const changed = destination.href !== window.location.href;
  if (changed) {
    if (replace) window.history.replaceState(null, '', destination);
    else window.history.pushState(null, '', destination);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  if (preserveScroll) return;
  if (!destination.hash) {
    const options = { top: 0, behavior: 'instant' };
    window.scrollTo(options);
    document.getElementById('main-content')?.scrollTo(options);
  }
  else if (!changed) anchorTarget(destination.hash)?.scrollIntoView({ block: 'start' });
}

export function useAnchorScroll(hash) {
  useEffect(() => {
    if (!hash) return;
    function scroll() {
      const target = anchorTarget(hash);
      if (!target) return false;
      target.scrollIntoView({ block: 'start' });
      return true;
    }

    if (scroll()) return;
    // Event card targets can appear after the catalog request finishes.
    const observer = new MutationObserver(() => { if (scroll()) observer.disconnect(); });
    observer.observe(document.querySelector('main'), { childList: true, subtree: true });
    const timeout = setTimeout(() => observer.disconnect(), 15_000);
    return () => {
      clearTimeout(timeout);
      observer.disconnect();
    };
  }, [hash]);
}
