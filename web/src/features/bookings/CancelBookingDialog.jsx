import React, { useLayoutEffect, useRef, useState } from 'react';

const HOLD_MS = 650;

export default function CancelBookingDialog({ selection, onCancel, onClose, successFocus }) {
  const dialog = useRef(null);
  const keepButton = useRef(null);
  const hold = useRef(null);
  const submitting = useRef(false);
  const cancelled = useRef(false);
  const [holding, setHolding] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    keepButton.current.focus();
    return () => {
      clearTimeout(hold.current);
      node.close();
      const { trigger } = selection;
      const row = document.getElementById(`booking-${selection.booking.id}`);
      const target = cancelled.current
        ? successFocus?.current ?? row
        : !trigger.isConnected || trigger.disabled ? row : trigger;
      target?.focus({ preventScroll: true });
    };
  }, [selection, successFocus]);

  function stopHolding() {
    clearTimeout(hold.current);
    hold.current = null;
    setHolding(false);
  }

  async function confirm() {
    if (submitting.current) return;
    submitting.current = true;
    stopHolding();
    setPending(true);
    setFailed(false);
    try {
      if (await onCancel(selection.booking.id)) {
        cancelled.current = true;
        onClose();
      } else {
        setFailed(true);
      }
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  function startHolding(event) {
    if (!event.isPrimary || event.button !== 0 || submitting.current || hold.current !== null) return;
    setHolding(true);
    hold.current = setTimeout(confirm, HOLD_MS);
  }

  return (
    <dialog className="booking-dialog cancel-booking-dialog" ref={dialog} aria-labelledby="cancel-booking-title"
      closedby={pending ? 'none' : 'closerequest'} onKeyDown={(event) => {
        if (submitting.current && event.key === 'Escape') event.preventDefault();
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!submitting.current) onClose();
      }}>
      <div className="grid gap-5">
        <header>
          <h2 id="cancel-booking-title">Cancel booking?</h2>
          <p>{selection.booking.eventName}</p>
        </header>
        {failed && <p className="booking-problem" role="alert">Couldn’t cancel this booking. Please try again.</p>}
        <p className="sr-only" role="status">{pending ? 'Cancelling booking…' : ''}</p>
        <div className="booking-dialog-actions">
          <button className="button-secondary" ref={keepButton} type="button" onClick={onClose} disabled={pending}>
            Keep booking
          </button>
          <button className="button-danger booking-hold" type="button" disabled={pending}
            data-holding={holding} style={{ '--hold-duration': `${HOLD_MS}ms` }}
            onPointerDown={startHolding} onPointerUp={stopHolding} onPointerLeave={stopHolding} onPointerCancel={stopHolding}
            onClick={(event) => { if (event.detail === 0) void confirm(); }}>
            <span>{pending ? 'Cancelling…' : 'Hold to cancel'}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
