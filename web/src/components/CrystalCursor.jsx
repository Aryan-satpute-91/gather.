import React, { useEffect, useRef } from 'react';

const SETTINGS = '(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)';

function cursorMode(target, pressed) {
  if (!(target instanceof Element)) return 'idle';
  if (target.closest(':disabled, [aria-disabled="true"]')) return 'disabled';
  if (target.closest('input, textarea, select, [contenteditable="true"]')) return 'text';
  if (target.closest('.reel-stage') && pressed) return 'drag';
  if (target.closest('button, a[href], [role="button"]')) return 'action';
  if (target.closest('.reel-stage')) return 'reel';
  if (target.closest('.event-card, .booking-row')) return 'card';
  return 'idle';
}

export default function CrystalCursor() {
  const orb = useRef(null);

  useEffect(() => {
    const cursor = orb.current;
    const root = document.documentElement;
    const settings = window.matchMedia(SETTINGS);
    let frame = 0;
    let active = false;
    let x = 0;
    let y = 0;
    let angle = 0;
    let stretch = 0;
    let velocity = 0;
    let previousFrame = 0;
    let previousMode = '';
    let wasPressed = false;

    function hide() {
      active = false;
      stretch = 0;
      velocity = 0;
      previousFrame = 0;
      previousMode = '';
      wasPressed = false;
      root.removeAttribute('data-crystal-cursor');
      cursor.removeAttribute('data-pressed');
      cursor.removeAttribute('data-visible');
    }

    function draw(time) {
      frame = 0;
      if (!active) return;
      const seconds = previousFrame ? Math.min(.032, (time - previousFrame) / 1000) : 1 / 60;
      previousFrame = time;
      // An underdamped spring lets the orb overshoot before it settles.
      velocity += (-185 * stretch - 14 * velocity) * seconds;
      stretch += velocity * seconds;
      const moving = Math.abs(stretch) > .002 || Math.abs(velocity) > .02;
      const squash = moving ? Math.max(-.16, Math.min(.38, stretch)) : 0;
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      cursor.style.setProperty('--cursor-angle', `${angle}rad`);
      cursor.style.setProperty('--cursor-wide', String(1 + squash));
      cursor.style.setProperty('--cursor-tall', String(1 - squash * .64));
      cursor.dataset.visible = '';
      if (moving) frame = requestAnimationFrame(draw);
      else previousFrame = 0;
    }

    function sync(event) {
      if (!settings.matches || event.pointerType !== 'mouse') {
        hide();
        return;
      }
      const dx = event.clientX - x;
      const dy = event.clientY - y;
      if (active && (dx || dy)) {
        angle = Math.atan2(dy, dx);
        stretch = Math.max(stretch, Math.min(.38, Math.hypot(dx, dy) * .018));
      }
      x = event.clientX;
      y = event.clientY;
      const pressed = (event.buttons & 1) !== 0;
      const mode = cursorMode(event.target, pressed);
      if (active && mode !== previousMode) velocity += mode === 'action' ? 1.5 : -.65;
      if (active && pressed !== wasPressed) velocity += pressed ? -2.1 : 1.9;
      previousMode = mode;
      wasPressed = pressed;
      cursor.dataset.mode = mode;
      cursor.toggleAttribute('data-pressed', pressed);
      root.dataset.crystalCursor = mode;
      active = true;
      if (!frame) frame = requestAnimationFrame(draw);
    }

    function leave(event) {
      if (!event.relatedTarget) hide();
    }

    function keyboard(event) {
      if (event.key === 'Tab' || event.key === 'Escape') hide();
    }

    const events = ['pointermove', 'pointerover', 'pointerdown', 'pointerup'];
    for (const event of events) document.addEventListener(event, sync, { passive: true });
    document.addEventListener('pointerout', leave, { passive: true });
    document.addEventListener('pointercancel', hide);
    document.addEventListener('keydown', keyboard);
    window.addEventListener('blur', hide);
    settings.addEventListener('change', hide);

    return () => {
      for (const event of events) document.removeEventListener(event, sync);
      document.removeEventListener('pointerout', leave);
      document.removeEventListener('pointercancel', hide);
      document.removeEventListener('keydown', keyboard);
      window.removeEventListener('blur', hide);
      settings.removeEventListener('change', hide);
      cancelAnimationFrame(frame);
      hide();
    };
  }, []);

  return <div className="crystal-cursor" ref={orb} aria-hidden="true"><span/></div>;
}
