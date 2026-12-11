import React, { useEffect, useRef } from 'react';
import reelArt from './assets/event-reel.jpg';

const wrap = (value, length) => ((value % length) + length) % length;
const curve = (position) => 0.103 * position + 0.0034 * position ** 3;

function placeCards(cards, phase, width, height) {
  const count = cards.length;
  const span = Math.max(width, 620);
  const gap = Math.min(12, Math.max(6, width * 0.009));

  for (let index = 0; index < count; index += 1) {
    const card = cards[index];
    const offset = wrap(index - phase + count / 2, count) - count / 2;
    const left = curve(offset - 0.5) * span + gap / 2;
    const right = curve(offset + 0.5) * span - gap / 2;
    const visible = left < width / 2 && right > -width / 2;
    card.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) continue;

    // Each card fits between two shared lane boundaries. The projection
    // changes the height of its edges while keeping those boundaries fixed.
    const progress = Math.min(1, Math.abs(offset) / 3.65);
    const cardHeight = height * (count === 1 ? 0.68 : 0.43 + 0.46 * progress ** 1.35);
    const cardWidth = count === 1 ? Math.min(width * 0.64, cardHeight * 0.75) : right - left;
    const tilt = -Math.sign(offset) * progress * 0.15;
    const center = count === 1 ? 0 : (left + right) / 2;
    card.style.width = `${cardWidth}px`;
    card.style.height = `${cardHeight}px`;
    card.style.transform = `translateX(${center}px) translate(-50%, -50%)
      matrix3d(1,0,0,${2 * tilt / cardWidth}, 0,1,0,0, 0,0,1,0, ${cardWidth * tilt / 2},0,0,1)`;
  }
}

export default function EventCarousel({ events, theme }) {
  const stage = useRef(null);
  const track = useRef(null);
  const motion = useRef({ phase: 2.5, speed: 0, target: null, drag: null, hovered: false, focused: false });
  const suppressClick = useRef(false);
  const featured = events.slice(0, 12);
  // Give a short lineup enough room to wrap past the clipped edges.
  const copies = featured.length > 1 ? Math.ceil(8 / featured.length) : 1;
  const slides = Array.from({ length: copies }, () => featured).flat();
  const count = slides.length;
  const canRotate = count > 1;

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const state = motion.current;
    if (count === 0) return;
    if (count === 1) state.phase = 0;
    state.target = null;
    state.speed = 0;
    const view = stage.current;
    const cards = track.current.children;
    let width = 0;
    let height = 0;
    let paintedPhase;
    let frame;
    let lastTime;

    function resize() {
      width = view.clientWidth;
      height = view.clientHeight;
      paintedPhase = undefined;
    }

    function animate(time) {
      const elapsed = lastTime === undefined ? 0 : Math.min(32, time - lastTime);
      lastTime = time;
      if (canRotate && !state.drag) {
        if (state.target !== null) {
          const distance = state.target - state.phase;
          if (reducedMotion.matches || Math.abs(distance) < 0.002) {
            state.phase = state.target;
            state.target = null;
          } else {
            state.phase += distance * (1 - Math.exp(-elapsed / 115));
          }
        } else if (!reducedMotion.matches && !state.focused) {
          state.phase += state.speed * elapsed;
          state.speed *= Math.exp(-elapsed / 235);
          if (Math.abs(state.speed) < 0.00005) {
            state.speed = 0;
            if (theme === 'light' && !state.hovered) state.phase += elapsed * 0.00029;
          }
        }
      }

      const phase = wrap(state.phase, count);
      if (width > 0 && height > 0 && paintedPhase !== phase) {
        placeCards(cards, phase, width, height);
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
    if (!canRotate || !event.isPrimary || event.button !== 0) return;
    const state = motion.current;
    state.target = null;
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
    const delta = (drag.x - event.clientX) / (Math.max(620, event.currentTarget.clientWidth) * 0.105);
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
  }

  function turn(direction) {
    const state = motion.current;
    state.speed = 0;
    state.target = (state.target ?? state.phase) + direction;
  }

  return (
    <section className="discovery-reel" aria-labelledby="discovery-title">
      <div className="reel-intro">
        <p className="reel-eyebrow">What’s on</p>
        <h1 id="discovery-title">Make a little room<br/> for wonder.</h1>
        <p>Find live music, workshops, and good reasons to get together.</p>
        <a className="reel-browse" href="#all-events">See all events <span aria-hidden="true">↓</span></a>
      </div>
      <div
        className="reel-stage"
        ref={stage}
        aria-label="Featured events"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onPointerEnter={(event) => { if (event.pointerType === 'mouse') motion.current.hovered = true; }}
        onPointerLeave={(event) => {
          motion.current.hovered = false;
          if (!suppressClick.current) endDrag(event);
        }}
        onFocusCapture={() => { motion.current.focused = true; }}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) motion.current.focused = false;
        }}
      >
        <div className="reel-pool" aria-hidden="true"/>
        <div className="reel-track" ref={track} style={{ '--art': `url("${reelArt}")` }}>
          {slides.map((event, index) => {
            const tile = (index % featured.length) % 8;
            return (
              <div
                className="reel-slide"
                key={`${event.id}-${Math.floor(index / featured.length)}`}
                style={{ '--tile-x': `${tile % 4 * (100 / 3)}%`, '--tile-y': `${tile > 3 ? 100 : 0}%` }}
              >
                <a
                  className="reel-poster"
                  href={`#event-${event.id}`}
                  aria-label={`View ${event.name}`}
                  draggable={false}
                  onClick={(click) => {
                    if (suppressClick.current && click.detail > 0) click.preventDefault();
                  }}
                >
                  <span>{event.name}</span>
                </a>
                <div className="reel-mirror" aria-hidden="true"><div/></div>
              </div>
            );
          })}
        </div>
      </div>
      {canRotate && <div className="reel-controls">
        <button type="button" onClick={() => turn(-1)} aria-label="Previous featured event">←</button>
        <span>Drag to explore</span>
        <button type="button" onClick={() => turn(1)} aria-label="Next featured event">→</button>
      </div>}
    </section>
  );
}
