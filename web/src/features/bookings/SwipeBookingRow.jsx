import React, { useRef, useState } from 'react';

export default function SwipeBookingRow({ enabled, onRequestCancel, children }) {
  const gesture = useRef(null);
  const action = useRef(null);
  const [revealed, setRevealed] = useState(false);

  function start(event) {
    if (!enabled || !event.isPrimary || event.pointerType !== 'touch' || event.target.closest('button, a')) return;
    const width = action.current.offsetWidth;
    if (!width) return;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, width, active: false };
  }

  function move(event) {
    const drag = gesture.current;
    if (drag?.id !== event.pointerId) return;
    const delta = event.clientX - drag.x;
    const vertical = event.clientY - drag.y;
    const row = event.currentTarget;
    if (!drag.active) {
      if (Math.abs(vertical) > 8 && Math.abs(vertical) > Math.abs(delta)) {
        gesture.current = null;
        return;
      }
      if (Math.abs(delta) <= 8) return;
      drag.active = true;
      row.setPointerCapture(event.pointerId);
      row.dataset.swiping = 'true';
    }
    const offset = (revealed ? -drag.width : 0) + delta;
    const edge = Math.max(-drag.width, Math.min(0, offset));
    const elastic = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : .18;
    row.style.setProperty('--booking-swipe-offset', `${edge + (offset - edge) * elastic}px`);
  }

  function finish(event) {
    // Touch starts with implicit capture on the child where the finger landed.
    if (event.type === 'lostpointercapture' && event.target !== event.currentTarget) return;
    const drag = gesture.current;
    if (drag?.id !== event.pointerId) return;
    gesture.current = null;
    if (drag.active && event.type === 'pointerup') {
      const delta = event.clientX - drag.x;
      if (delta < -28) setRevealed(true);
      if (delta > 28) setRevealed(false);
    }
    delete event.currentTarget.dataset.swiping;
    event.currentTarget.style.removeProperty('--booking-swipe-offset');
  }

  return (
    <div className="booking-swipe" data-revealed={enabled && revealed}
      onPointerDown={start} onPointerMove={move} onPointerUp={finish}
      onPointerCancel={finish} onLostPointerCapture={finish}>
      {enabled && (
        <button ref={action} className="button-danger booking-swipe-action" type="button" disabled={!revealed}
          onClick={onRequestCancel}>Cancel booking</button>
      )}
      {children}
    </div>
  );
}
