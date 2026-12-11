import React, { useEffect, useRef } from 'react';
import reelArt from './assets/event-reel.jpg';

const wrap = (value, length) => ((value % length) + length) % length;
// Each panel in the artwork sheet is 384 × 512 pixels.
const POSTER_RATIO = 3 / 4;
const ARC_SAMPLES_PER_CARD = 16;
const AUTOPLAY_SPEED = 0.00052;

function arcDepth(x, { halfWidth, radius, travel }) {
  if (travel === 0) return 0;
  const distance = Math.min(Math.abs(x), halfWidth);
  const rise = distance ** 2 / (radius + Math.sqrt(radius ** 2 - distance ** 2));
  return rise / travel;
}

function arcHeight(x, arc) {
  return arc.centerHeight + arc.heightRange * arcDepth(x, arc);
}

function measureReel(stage) {
  const height = stage.clientHeight;
  const width = Math.min(stage.clientWidth, height * 7.5);
  const gap = Math.min(14, Math.max(6, width * 0.008));
  const outerHeight = height * 0.865;
  const centerHeight = Math.min(outerHeight * 0.53, (70 + width * 0.053) / POSTER_RATIO);
  const halfWidth = width / 2;
  const travel = Math.min(height * 0.15, halfWidth * 0.6);
  const radius = travel > 0 ? (halfWidth ** 2 + travel ** 2) / (2 * travel) : Infinity;
  const arc = { centerHeight, halfWidth, radius, travel, heightRange: outerHeight - centerHeight };

  // Sample the spacing once per resize. A taller part of the arc gets a
  // wider lane so its cards still fill the available space.
  const samples = [0];
  let x = 0;
  while (x <= halfWidth) {
    const step = (arcHeight(x, arc) * POSTER_RATIO + gap) / ARC_SAMPLES_PER_CARD;
    x += (arcHeight(x + step / 2, arc) * POSTER_RATIO + gap) / ARC_SAMPLES_PER_CARD;
    samples.push(x);
  }
  return { width, height, gap, pitch: centerHeight * POSTER_RATIO + gap, arc, samples };
}

function laneEdge(offset, { arc, samples }) {
  const step = Math.abs(offset) * ARC_SAMPLES_PER_CARD;
  const index = Math.min(Math.floor(step), samples.length - 2);
  const x = samples[index] + (samples[index + 1] - samples[index]) * (step - index);
  const depth = arcDepth(x, arc);
  return {
    x: Math.sign(offset) * x,
    y: arc.travel * (depth - 0.6),
    height: arc.centerHeight + arc.heightRange * depth,
  };
}

function placeCards(cards, phase, layout) {
  const { width, height, gap } = layout;
  const count = cards.length;

  for (let index = 0; index < count; index += 1) {
    const card = cards[index];
    const offset = wrap(index - phase + count / 2, count) - count / 2;
    const leftEdge = laneEdge(offset - 0.5, layout);
    const rightEdge = laneEdge(offset + 0.5, layout);
    const left = leftEdge.x + gap / 2;
    const right = rightEdge.x - gap / 2;
    const visible = left < width / 2 && right > -width / 2;
    card.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) continue;

    const cardWidth = count === 1
      ? Math.min(width * 0.68, height * 0.725 * POSTER_RATIO)
      : right - left;
    const cardHeight = cardWidth / POSTER_RATIO;
    const center = count === 1 ? 0 : (left + right) / 2;
    const leftHeight = count === 1 ? cardHeight : leftEdge.height;
    const rightHeight = count === 1 ? cardHeight : rightEdge.height;
    const heightSum = leftHeight + rightHeight;
    const tilt = (leftHeight - rightHeight) / heightSum;
    const verticalScale = 2 * leftHeight * rightHeight / (heightSum * cardHeight);

    // Both sides of a gap share the same height and vertical position. Apply
    // the perspective weights so those edges follow the arc as the reel moves.
    const leftY = count === 1 ? 0 : leftEdge.y * (1 - tilt);
    const rightY = count === 1 ? 0 : rightEdge.y * (1 + tilt);
    const verticalSlant = (rightY - leftY) / cardWidth;
    const verticalOffset = (leftY + rightY) / 2;
    const edgeFade = Math.max(0, Math.min(1, (Math.abs(center) / layout.arc.halfWidth - 0.5) * 2));
    const blur = Math.min(2.8, 1 + width / 850) * edgeFade ** 1.6;

    card.style.width = `${cardWidth}px`;
    card.style.height = `${cardHeight}px`;
    card.style.setProperty('--poster-radius', `${Math.min(24, cardWidth * 0.11)}px`);
    card.style.setProperty('--poster-blur', `${blur.toFixed(2)}px`);
    card.style.transform = `translateX(${center}px) translate(-50%, -50%)
      matrix3d(1,${verticalSlant},0,${2 * tilt / cardWidth}, 0,${verticalScale},0,0, 0,0,1,0, ${cardWidth * tilt / 2},${verticalOffset},0,1)`;
  }
}

export default function EventCarousel({ events, theme }) {
  const stage = useRef(null);
  const track = useRef(null);
  const layout = useRef(null);
  const motion = useRef({ phase: 2.5, speed: 0, target: null, drag: null, hovered: false, focused: false });
  const suppressClick = useRef(false);
  const featured = events.slice(0, 12);
  // Make the loop long enough to wrap offscreen even on a wide, short display.
  const copies = featured.length > 1 ? Math.ceil(26 / featured.length) : 1;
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
            if (!state.hovered) state.phase += elapsed * AUTOPLAY_SPEED;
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
        onFocusCapture={(event) => {
          motion.current.focused = event.target.matches(':focus-visible');
        }}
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
