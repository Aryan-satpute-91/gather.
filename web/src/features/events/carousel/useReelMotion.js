import { useEffect, useRef } from 'react';
import { measureReel, placeCards, wrap } from './reelLayout.js';

const AUTOPLAY_SPEED = 0.00052;
const SNAP_SPEED = 0.00022;
const SNAP_PAUSE_MS = 950;

export default function useReelMotion(count, theme) {
  const stage = useRef(null);
  const track = useRef(null);
  const layout = useRef(null);
  const motion = useRef({
    phase: 2.5, speed: 0, target: null, snapPending: false, resumeAt: 0,
    drag: null, hovered: false, focused: false,
  });
  const suppressClick = useRef(false);
  const canRotate = count > 1;

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const state = motion.current;
    if (count === 0) return;
    if (count === 1) state.phase = 0;
    state.target = null;
    state.speed = 0;
    state.snapPending = false;
    const view = stage.current;
    const reel = track.current;
    const cards = reel.children;
    let paintedPhase;
    let frame;
    let lastTime;

    function resize() {
      layout.current = measureReel(view);
      reel.style.maxWidth = `${layout.current.width}px`;
      paintedPhase = undefined;
    }

    function animate(time) {
      const elapsed = lastTime === undefined ? 0 : Math.min(32, time - lastTime);
      lastTime = time;
      if (canRotate && !state.drag) {
        if (state.snapPending && (reducedMotion.matches || state.focused || Math.abs(state.speed) < SNAP_SPEED)) {
          state.target = Math.round(state.phase);
          state.snapPending = false;
        }
        if (state.target !== null) {
          const distance = state.target - state.phase;
          if (reducedMotion.matches || (Math.abs(distance) < 0.002 && Math.abs(state.speed) < 0.00005)) {
            state.phase = state.target;
            state.target = null;
            state.speed = 0;
            state.resumeAt = time + SNAP_PAUSE_MS;
          } else {
            // A damped spring settles on the centered card with a small elastic overshoot.
            state.speed = (state.speed + distance * 0.00046 * elapsed) * Math.exp(-elapsed / 43);
            state.phase += state.speed * elapsed;
          }
        } else if (!reducedMotion.matches && !state.focused) {
          state.phase += state.speed * elapsed;
          state.speed *= Math.exp(-elapsed / 235);
          if (!state.snapPending && !state.hovered && time >= state.resumeAt) {
            state.phase += elapsed * AUTOPLAY_SPEED;
          }
        }
      }

      const phase = wrap(state.phase, count);
      const bounds = layout.current;
      if (bounds.width > 0 && bounds.height > 0 && paintedPhase !== phase) {
        placeCards(cards, phase, bounds);
        if (theme === 'dark') view.style.setProperty('--ripple-offset', `${16 * Math.sin(phase * 2 * Math.PI / count)}px`);
        paintedPhase = phase;
      }
      frame = requestAnimationFrame(animate);
    }

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(view);
    frame = requestAnimationFrame(animate);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [canRotate, count, theme]);

  function startDrag(event) {
    suppressClick.current = false;
    if (!canRotate || !layout.current?.pitch || !event.isPrimary || event.button !== 0) return;
    const state = motion.current;
    state.target = null;
    state.snapPending = false;
    state.speed = 0;
    state.drag = { id: event.pointerId, startX: event.clientX, x: event.clientX, time: event.timeStamp };
  }

  function moveDrag(event) {
    const state = motion.current;
    const drag = state.drag;
    if (!drag || drag.id !== event.pointerId) return;
    if (!suppressClick.current) {
      if (Math.abs(event.clientX - drag.startX) < 5) return;
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const delta = (drag.x - event.clientX) / layout.current.pitch;
    state.phase += delta;
    const speed = delta / Math.max(8, event.timeStamp - drag.time);
    state.speed = Math.max(-0.02, Math.min(0.02, speed));
    drag.x = event.clientX;
    drag.time = event.timeStamp;
  }

  function endDrag(event) {
    const state = motion.current;
    if (state.drag?.id !== event.pointerId) return;
    if (event.type !== 'pointerup' || event.timeStamp - state.drag.time > 90) state.speed = 0;
    state.drag = null;
    state.snapPending = suppressClick.current;
  }

  function turn(direction) {
    const state = motion.current;
    state.speed = 0;
    state.snapPending = false;
    state.target = (state.target ?? Math.round(state.phase)) + direction;
  }

  function enterStage(event) {
    if (event.pointerType === 'mouse') motion.current.hovered = true;
  }

  function leaveStage(event) {
    motion.current.hovered = false;
    if (!suppressClick.current) endDrag(event);
  }

  function focusStage(event) {
    motion.current.focused = event.target.matches(':focus-visible');
  }

  function blurStage(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) motion.current.focused = false;
  }

  function followPoster(event) {
    if (suppressClick.current && event.detail > 0) event.preventDefault();
  }

  return {
    stage, track, canRotate, turn, followPoster,
    stageHandlers: {
      onPointerDown: startDrag,
      onPointerMove: moveDrag,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onLostPointerCapture: endDrag,
      onPointerEnter: enterStage,
      onPointerLeave: leaveStage,
      onFocusCapture: focusStage,
      onBlurCapture: blurStage,
    },
  };
}
