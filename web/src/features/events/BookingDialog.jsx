import React, { useLayoutEffect, useRef } from 'react';
import { PAGES } from '../../app/routes.js';
import AppLink from '../../components/AppLink.jsx';
import { formatDate, formatPrice, hasStarted } from '../../shared/format.js';
import useBookingReview from './useBookingReview.js';

export default function BookingDialog({ selection, book, refreshEvent, onClose, onBooked }) {
  const { event, tickets, pending, phase, problem, blocked, unavailable, changeTickets, confirm, refreshAvailability } =
    useBookingReview(selection.event, { book, refreshEvent, onBooked });
  const dialog = useRef(null);
  const title = useRef(null);
  const started = hasStarted(event.startsAt);
  const invalidQuantity = tickets > event.seats;
  const ticketLabel = tickets === 1 ? 'ticket' : 'tickets';
  const notice = problem?.message || (started ? 'This event has already started.' : '');

  useLayoutEffect(() => {
    const node = dialog.current;
    const trigger = selection.trigger;
    node.showModal();
    title.current.focus();
    return () => {
      node.close();
      if (trigger?.isConnected) {
        (trigger.disabled ? trigger.closest('article') : trigger)?.focus({ preventScroll: true });
      }
    };
  }, [selection.trigger]);

  return (
    <dialog
      ref={dialog} className="booking-dialog" aria-labelledby="booking-dialog-title"
      closedby={pending ? 'none' : 'closerequest'}
      onKeyDown={(event) => {
        if (pending && event.key === 'Escape') event.preventDefault();
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
    >
      <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); void confirm(); }}>
        <header>
          <span className="eyebrow">Review booking</span>
          <h2 id="booking-dialog-title" ref={title} tabIndex={-1}>{event.name}</h2>
        </header>
        <dl className="booking-details grid grid-cols-2 gap-x-4 gap-y-3">
          <div><dt>Date and time</dt><dd><time dateTime={event.startsAt}>{formatDate(event.startsAt)}</time></dd></div>
          <div><dt>Venue</dt><dd>{event.venue}</dd></div>
          <div><dt>Price per ticket</dt><dd>{formatPrice(event.price)}</dd></div>
          <div><dt>Available seats</dt><dd>{problem?.kind === 'removed' ? 'Unavailable' : event.seats}</dd></div>
        </dl>
        <div className="booking-review-total">
          <div className="booking-quantity" role="group" aria-label="Ticket quantity">
            <button
              className="button-icon" type="button"
              aria-label={invalidQuantity && !unavailable ? `Set quantity to ${event.seats}` : 'Remove one ticket'}
              disabled={pending || blocked || tickets <= 1} onClick={() => changeTickets(-1)}
            >−</button>
            <span>{tickets}</span>
            <button className="button-icon" type="button" aria-label="Add one ticket"
              disabled={pending || blocked || tickets >= event.seats} onClick={() => changeTickets(1)}>+</button>
          </div>
          <p className="booking-total" role="status" aria-atomic="true">
            {tickets} {ticketLabel} × {formatPrice(event.price)} = <strong>{formatPrice(tickets * event.price)}</strong>
          </p>
        </div>
        {notice && <p className="booking-problem" role="alert">{notice}</p>}
        <p role="status" className={phase === 'refreshing' ? undefined : 'sr-only'}>
          {phase === 'refreshing' ? 'Checking availability…' : phase === 'booking' ? 'Booking…' : ''}
        </p>
        {problem?.kind === 'unknown' && (
          <AppLink className="booking-review-link" to={PAGES.bookings.path}>View my bookings</AppLink>
        )}
        {problem?.kind === 'refresh' && (
          <button className="button-secondary justify-self-start" disabled={pending} type="button" onClick={refreshAvailability}>
            Check availability
          </button>
        )}
        <div className="booking-dialog-actions">
          <button className="button-secondary" disabled={pending} type="button" onClick={onClose}>Go back</button>
          <button className="button button-accent" disabled={pending || blocked || invalidQuantity} type="submit">
            {phase === 'booking' ? 'Booking…' : 'Confirm booking'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
