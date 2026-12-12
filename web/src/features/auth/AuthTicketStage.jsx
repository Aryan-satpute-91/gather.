import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import Brand from '../../components/Brand.jsx';
import concert from '../../assets/auth/live-concert.webp';
import gallery from '../../assets/auth/museum-gallery.webp';
import vinyl from '../../assets/auth/vinyl-night.webp';

const TICKETS = [
  { photo: vinyl, venue: 'Blue Room', title: 'Vinyl Sessions', detail: 'Analog Groove' },
  { photo: gallery, venue: 'Meridian Museum', title: 'After Hours', detail: 'Museum Gallery' },
  { photo: concert, venue: 'Greenhouse Hall', title: 'Live Concert', detail: 'Main Stage Pass' },
];

const SHUFFLE_INTERVAL_MS = 2000;
const nextTicket = (index) => (index + 1) % TICKETS.length;

export default function AuthTicketStage({ registering, dark }) {
  const [front, setFront] = useState(dark ? 0 : 2);
  const [floating, setFloating] = useState(true);
  const ticketRig = useRef(null);

  const shuffle = useCallback(() => {
    const outgoing = ticketRig.current?.querySelector('[data-position="0"]');
    if (outgoing?.animate && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      const lift = outgoing.getAnimations().find((animation) => animation.id === 'auth-ticket-lift');
      const start = getComputedStyle(outgoing).translate;
      lift?.cancel();

      // Animate the lift independently so the slot can still glide to the back.
      outgoing.animate([
        { translate: start, easing: 'ease-out' },
        { translate: '0 calc(-1 * var(--ticket-lift)) 30px', offset: .28, easing: 'ease-in-out' },
        { translate: '0 calc(-.75 * var(--ticket-lift)) 12px', offset: .64, easing: 'ease-in-out' },
        { translate: 'none' },
      ], { duration: 1100 }).id = 'auth-ticket-lift';
    }
    setFront(nextTicket);
  }, []);

  useEffect(() => {
    if (!floating) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hover = window.matchMedia('(hover: hover)');
    // Leave a full interval after each manual shuffle.
    const interval = window.setInterval(() => {
      const rig = ticketRig.current;
      if (reducedMotion.matches || document.hidden || !rig || rig.querySelector(':focus-visible')) return;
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
                    shuffle();
                    if (event.detail === 0) {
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
          <>
            <p className="auth-stage-hint">
              <span className="auth-stage-pointer-hint">Hover to tilt the stack. </span>
              Select a ticket to shuffle.
            </p>
            <a className="auth-stage-next" href="#auth-page-footer" aria-label="Go to footer">
              <ArrowDown size={15} aria-hidden="true"/>
            </a>
          </>
        ) : <p className="auth-stage-description">Discover concerts, workshops, and more.</p>}
      </div>
    </section>
  );
}
