import React, { useState } from 'react';
import Brand from '../../components/Brand.jsx';
import concert from '../../assets/auth/live-concert.webp';
import gallery from '../../assets/auth/museum-gallery.webp';
import vinyl from '../../assets/auth/vinyl-night.webp';

const TICKETS = [
  { photo: concert, category: 'Concert', title: 'Live Concert', detail: 'Main Stage Pass' },
  { photo: vinyl, category: 'Listening session', title: 'Vinyl Night', detail: 'Analog Groove' },
  { photo: gallery, category: 'Exhibition', title: 'After Hours', detail: 'Museum Gallery' },
];

export default function AuthTicketStage({ registering }) {
  const [front, setFront] = useState(0);
  const [floating, setFloating] = useState(true);

  function shuffle() {
    setFront((index) => (index + 1) % TICKETS.length);
  }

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
    <section className="auth-ticket-stage" aria-label="Gather ticket preview">
      <div className="auth-stage-header">
        <div className="auth-stage-brand"><Brand/></div>
        <div className="auth-stage-controls" role="group" aria-label="Ticket preview controls">
          <button className="auth-float-toggle" type="button" aria-pressed={floating}
            onClick={() => setFloating((value) => !value)}>Slow float</button>
          <button type="button" onClick={shuffle}>Shuffle</button>
        </div>
      </div>
      <div className="auth-ticket-scene" data-floating={floating}
        onPointerMove={tilt} onPointerLeave={resetTilt}>
        <div className="auth-ticket-rig">
          {TICKETS.map(({ photo, category, title, detail }, index) => (
            <div className="auth-ticket-slot" key={title}
              data-position={(index - front + TICKETS.length) % TICKETS.length}>
              <div className="auth-ticket-floater" style={{ '--ticket-delay': `${index * -1.4}s` }}>
                <button className="auth-ticket" type="button" tabIndex={index === front ? undefined : -1}
                  aria-label={`Shuffle ticket preview. ${title}, ${detail}`}
                  onClick={(event) => {
                    const next = (front + 1) % TICKETS.length;
                    setFront(next);
                    if (event.detail === 0) {
                      event.currentTarget.closest('.auth-ticket-rig').querySelector('[data-position="1"] button').focus();
                    }
                  }}>
                  <img src={photo} alt="" width="768" height="432" draggable="false"/>
                  <span className="auth-ticket-copy">
                    <span className="auth-ticket-category">{category}</span>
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
      <p className="auth-stage-headline">
        {registering ? 'Your front row to the city.' : 'Step into live moments.'}
      </p>
    </section>
  );
}
