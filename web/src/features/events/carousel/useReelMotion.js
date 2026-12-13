import { useEffect, useRef } from 'react';
import { measureReel, placeCards, wrap } from './reelLayout.js';

const AUTOPLAY_SPEED = 0.00046;
const AUTOPLAY_RAMP_MS = 180;
const DRAG_RESPONSE_MS = 16;
const VELOCITY_WINDOW_MS = 40;
const MAX_DRAG_SPEED = 0.012;
const RELEASE_GLIDE_MS = 160;
const RELEASE_IDLE_MS = 100;
const SETTLE_MS = 100;
const SNAP_PAUSE_MS = 950;

function aimAt(state, target, speed = state.speed) {
  const distance = target - state.phase;
  const direction = Math.sign(distance);
  state.target = target;
  state.speed = direction * Math.max(0, Math.min(direction * speed, Math.abs(distance) / SETTLE_MS));
}

function settle(state, time, elapsed, reduceMotion) {
  const offset = state.phase - state.target;
  if (reduceMotion || (Math.abs(offset) < 0.001 && Math.abs(state.speed) < 0.00002)) {
    state.phase = state.target;
    state.target = null;
    state.speed = 0;
    state.resumeAt = time + SNAP_PAUSE_MS;
    return;
  }

  // A critically damped spring reaches the chosen card without overshooting.
  const slope = state.speed + offset / SETTLE_MS;
  const decay = Math.exp(-elapsed / SETTLE_MS);
  state.phase = state.target + (offset + slope * elapsed) * decay;
  state.speed = (state.speed - slope * elapsed / SETTLE_MS) * decay;
}

export default function useReelMotion(count) {
  const stage = useRef(null);
  const track = useRef(null);
  const layout = useRef(null);
  const motion = useRef({
    phase: 2.5, speed: 0, target: null, resumeAt: 0,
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
    state.drag = null;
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
      const elapsed = lastTime === undefined ? 0 : Math.min(64, time - lastTime);
      lastTime = time;
      if (canRotate) {
        if (state.drag) {
          const follow = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / DRAG_RESPONSE_MS);
          state.phase += (state.drag.phase - state.phase) * follow;
        } else if (state.target !== null) {
          settle(state, time, elapsed, reducedMotion.matches);
        } else if (reducedMotion.matches || state.focused) {
          state.speed = 0;
        } else {
          const cruisingSpeed = !state.hovered && time >= state.resumeAt ? AUTOPLAY_SPEED : 0;
          const ramp = 1 - Math.exp(-elapsed / AUTOPLAY_RAMP_MS);
          state.speed += (cruisingSpeed - state.speed) * ramp;
          if (cruisingSpeed === 0 && state.speed < 0.000001) state.speed = 0;
          state.phase += state.speed * elapsed;
        }
      }

      const phase = wrap(state.phase, count);
      const bounds = layout.current;
      if (bounds.width > 0 && bounds.height > 0 && paintedPhase !== phase) {
        placeCards(cards, phase, bounds);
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
  }, [canRotate, count]);

  function startDrag(event) {
    suppressClick.current = false;
    if (!canRotate || !layout.current?.pitch || !event.isPrimary || event.button !== 0) return;
    const state = motion.current;
    state.target = null;
    state.speed = 0;
    state.drag = {
      id: event.pointerId, startX: event.clientX, x: event.clientX,
      phase: state.phase, speed: 0, time: event.timeStamp,
    };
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
    const elapsed = Math.max(8, event.timeStamp - drag.time);
    const speed = Math.max(-MAX_DRAG_SPEED, Math.min(MAX_DRAG_SPEED, delta / elapsed));
    drag.phase += delta;
    drag.speed += (speed - drag.speed) * (1 - Math.exp(-elapsed / VELOCITY_WINDOW_MS));
    drag.x = event.clientX;
    drag.time = event.timeStamp;
  }

  function endDrag(event) {
    // Touch starts with implicit capture on the poster before the stage takes it over.
    if (event.type === 'lostpointercapture' && event.target !== event.currentTarget) return;
    const state = motion.current;
    const drag = state.drag;
    if (drag?.id !== event.pointerId) return;
    state.drag = null;
    if (!suppressClick.current) return;
    const idle = event.timeStamp - drag.time;
    const coast = event.type === 'pointerup' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const speed = coast ? drag.speed * Math.max(0, 1 - idle / RELEASE_IDLE_MS) : 0;
    aimAt(state, Math.round(drag.phase + speed * RELEASE_GLIDE_MS), speed);
  }

  function turn(direction) {
    const state = motion.current;
    aimAt(state, (state.target ?? Math.round(state.phase)) + direction);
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
