import React, { useCallback, useEffect, useRef, useState } from 'react';
import Brand from '../../components/Brand.jsx';
import concert from '../../assets/auth/live-concert.webp';
import gallery from '../../assets/auth/museum-gallery.webp';
import vinyl from '../../assets/auth/vinyl-night.webp';

const TICKETS = [
  { photo: vinyl, venue: 'Blue Room', title: 'Vinyl Sessions', detail: 'Analog Groove' },
  { photo: gallery, venue: 'Meridian Museum', title: 'After Hours', detail: 'Museum Gallery' },
  { photo: concert, venue: 'Greenhouse Hall', title: 'Live Concert', detail: 'Main Stage Pass' },
];

const SHUFFLE_INTERVAL_MS = 3000;
const PLACEMENT_DURATION_MS = 1400;
const LIFT_END = .35;
const CARRY_END = .72;
const nextTicket = (index) => (index + 1) % TICKETS.length;

function easeBetween(progress, start, end) {
  const phase = Math.min(1, Math.max(0, (progress - start) / (end - start)));
  return phase * phase * (3 - 2 * phase);
}

const PATH_SAMPLES = 60;
const PLACEMENT_KEYFRAMES = Array.from({ length: PATH_SAMPLES + 1 }, (_, sample) => {
  const progress = sample / PATH_SAMPLES;
  const pickup = easeBetween(progress, 0, LIFT_END);
  const landing = easeBetween(progress, CARRY_END, 1);
  // Overlapping the lift and sideways motion rounds the corners. Depth changes only at full lift.
  const across = easeBetween(progress, .24, .84);
  const depth = easeBetween(progress, LIFT_END, CARRY_END);
  const raised = pickup - landing;
  const x = `calc(${2 * across - 1} * var(--ticket-offset-x))`;
  const y = `calc(${1 - pickup - landing} * var(--ticket-offset-y) + ${raised} * var(--ticket-carry-y))`;
  const z = `calc(${1 - depth} * var(--ticket-front-depth) + ${depth} * var(--ticket-back-depth))`;
  const scale = `calc(${1 - raised} * var(--ticket-resting-scale) + ${raised} * var(--ticket-lifted-scale))`;
  return { offset: progress, transform: `translate3d(${x}, ${y}, ${z}) var(--ticket-angle) scale(${scale})` };
});

function moveIntoPlace(ticket, start, end) {
  ticket.animate([
    { transform: `var(--ticket-${start})` },
    { transform: `var(--ticket-${end})` },
  ], {
    delay: PLACEMENT_DURATION_MS * LIFT_END,
    duration: PLACEMENT_DURATION_MS * (CARRY_END - LIFT_END),
    easing: 'cubic-bezier(.45, 0, .25, 1)',
    fill: 'backwards',
  });
}

export default function AuthTicketStage({ registering, dark }) {
  const [front, setFront] = useState(dark ? 0 : 2);
  const [floating, setFloating] = useState(true);
  const ticketRig = useRef(null);
  const placement = useRef(null);

  const shuffle = useCallback(() => {
    if (placement.current?.playState === 'running') return false;

    const rig = ticketRig.current;
    const outgoing = rig?.querySelector('[data-position="0"]');
    if (outgoing?.animate && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      placement.current = outgoing.animate(PLACEMENT_KEYFRAMES, { duration: PLACEMENT_DURATION_MS });
      moveIntoPlace(rig.querySelector('[data-position="1"]'), 'middle', 'front');
      moveIntoPlace(rig.querySelector('[data-position="2"]'), 'back', 'middle');
    }
    setFront(nextTicket);
    return true;
  }, []);

  useEffect(() => {
    if (!floating) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hover = window.matchMedia('(hover: hover)');
    // Leave a full interval after each manual shuffle.
    const interval = window.setInterval(() => {
      const rig = ticketRig.current;
      if (reducedMotion.matches || document.hidden || !rig?.getClientRects().length || rig.querySelector(':focus-visible')) return;
      if (hover.matches && rig.matches(':hover')) return;
      shuffle();
    }, SHUFFLE_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [floating, front, shuffle]);

  function tilt(event) {
    if (event.pointerType !== 'mouse' || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    const { currentTarget, clientX, clientY } = event;
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    currentTarget.style.setProperty('--ticket-tilt-x', `${(0.5 - (clientY - top) / height) * 12}deg`);
    currentTarget.style.setProperty('--ticket-tilt-y', `${((clientX - left) / width - 0.5) * 16}deg`);
  }

  function resetTilt({ currentTarget }) {
    currentTarget.style.removeProperty('--ticket-tilt-x');
    currentTarget.style.removeProperty('--ticket-tilt-y');
  }

  return (
    <section className="auth-ticket-stage" aria-label="Gather ticket preview" data-floating={floating}>
      <div className="auth-stage-header">
        <div className="auth-stage-brand"><Brand size={13}/></div>
        <div className="auth-stage-controls" role="group" aria-label="Ticket preview controls">
          <button className="auth-float-toggle" type="button" aria-pressed={floating}
            onClick={() => setFloating(true)}>Auto shuffle</button>
          <button className="auth-float-toggle" type="button" aria-pressed={!floating}
            onClick={() => setFloating(false)}>Pause</button>
          <button type="button" onClick={shuffle}>Shuffle</button>
        </div>
      </div>
      <div className="auth-ticket-scene"
        onPointerMove={tilt} onPointerLeave={resetTilt}>
        <div className="auth-ticket-rig" ref={ticketRig}>
          {TICKETS.map(({ photo, venue, title, detail }, index) => (
            <div className="auth-ticket-slot" key={title}
              data-position={(index - front + TICKETS.length) % TICKETS.length}>
              <div className="auth-ticket-floater" style={{ '--ticket-delay': `${index * -1.4}s` }}>
                <button className="auth-ticket" type="button" tabIndex={index === front ? undefined : -1}
                  aria-label={`Shuffle ticket preview. ${title}, ${detail}`}
                  onClick={(event) => {
                    if (shuffle() && event.detail === 0) {
                      event.currentTarget.closest('.auth-ticket-rig').querySelector('[data-position="1"] button').focus();
                    }
                  }}>
                  <img src={photo} alt="" width="768" height="432" draggable="false"/>
                  <span className="auth-ticket-copy">
                    <span className="auth-ticket-venue">{venue}</span>
                    <span>
                      <strong>{title}</strong>
                      <span>{detail}</span>
                    </span>
                  </span>
                  <span className="auth-ticket-stub" aria-hidden="true"/>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="auth-stage-footer">
        <p className="auth-stage-headline">
          {registering ? 'Your front row to the city.' : 'Step into live moments.'}
        </p>
        {dark ? (
          <p className="auth-stage-hint">
            <span className="auth-stage-pointer-hint">Hover to tilt the stack. </span>
            Select a ticket to shuffle.
          </p>
        ) : <p className="auth-stage-description">Discover concerts, workshops, and more.</p>}
      </div>
    </section>
  );
}
