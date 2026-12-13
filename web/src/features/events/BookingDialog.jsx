import React, { useLayoutEffect, useRef } from 'react';
import { Check, CreditCard } from 'lucide-react';
import { PAGES } from '../../app/routes.js';
import AppLink from '../../components/AppLink.jsx';
import RollingNumber from '../../components/RollingNumber.jsx';
import { formatDate, formatPrice, hasStarted } from '../../shared/format.js';
import { eventPhoto } from './eventPhotography.js';
import useBookingReview from './useBookingReview.js';

function animateBookingPhoto(dialog, photo, from) {
  if (!from || from.top < 0 || from.bottom > window.innerHeight || !photo.animate) return;

  const to = photo.getBoundingClientRect();
  const flight = photo.cloneNode();
  flight.className = 'booking-photo-flight';
  flight.setAttribute('aria-hidden', 'true');
  dialog.append(flight);
  photo.style.visibility = 'hidden';

  const frames = [from, to].map(({ left, top, width, height }, index) => ({
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
    borderRadius: index === 0 ? '0px' : getComputedStyle(photo).borderRadius,
  }));
  const move = flight.animate(frames, { duration: 310, easing: 'cubic-bezier(.2, .8, .25, 1)', fill: 'both' });
  function revealPhoto() {
    flight.remove();
    photo.style.removeProperty('visibility');
  }
  move.addEventListener('finish', revealPhoto, { once: true });
  return () => {
    move.cancel();
    revealPhoto();
  };
}

function DemoPayment({ heading, tickets, ticketLabel, price }) {
  return (
    <section className="booking-payment" aria-labelledby="demo-payment-title">
      <div>
        <h3 id="demo-payment-title" ref={heading} tabIndex={-1}>Demo payment</h3>
        <p>No money will be charged.</p>
      </div>
      <div className="booking-payment-method">
        <CreditCard size={21} aria-hidden="true"/>
        <span>Demo card</span>
        <span className="booking-payment-card-number"><span className="sr-only">Ending in </span><span aria-hidden="true">•••• </span>4242</span>
      </div>
      <dl className="booking-payment-summary">
        <div><dt>Tickets</dt><dd>{tickets} {ticketLabel} × {formatPrice(price)}</dd></div>
        <div><dt>Total</dt><dd><strong>{formatPrice(tickets * price)}</strong></dd></div>
      </dl>
    </section>
  );
}

export default function BookingDialog({ selection, book, refreshEvent, onClose, onBooked }) {
  const {
    event, tickets, step, pending, phase, problem, blocked, unavailable, readyToBook,
    changeTickets, goToPayment, goToReview, confirm, refreshAvailability,
  } = useBookingReview(selection.event, { book, refreshEvent, onBooked });
  const dialog = useRef(null);
  const form = useRef(null);
  const title = useRef(null);
  const paymentTitle = useRef(null);
  const photo = useRef(null);
  const showPayment = step === 'payment';
  const started = hasStarted(event.startsAt);
  const invalidQuantity = tickets > event.seats;
  const ticketLabel = tickets === 1 ? 'ticket' : 'tickets';
  const notice = problem?.message || (started ? 'This event has already started.' : '');
  const submitLabel = phase === 'refreshing' ? 'Checking availability…'
    : phase === 'booking' ? 'Confirming booking…'
    : showPayment ? 'Simulate payment' : 'Continue to payment';

  useLayoutEffect(() => {
    const node = dialog.current;
    const { trigger, triggerBounds, photoBounds } = selection;
    node.showModal();

    let entrance;
    let stopPhoto;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const body = form.current;
      const bounds = body.getBoundingClientRect();
      const x = Math.max(0, Math.min(bounds.width, triggerBounds.left + triggerBounds.width / 2 - bounds.left));
      const y = Math.max(0, Math.min(bounds.height, triggerBounds.top + triggerBounds.height / 2 - bounds.top));
      const transformOrigin = `${x}px ${y}px`;
      stopPhoto = animateBookingPhoto(node, photo.current, photoBounds);
      entrance = body.animate?.(
        [{ transformOrigin, transform: 'scale(.965)', opacity: .45 },
          { transformOrigin, transform: 'scale(1)', opacity: 1 }],
        { duration: 260, easing: 'cubic-bezier(.22, .75, .25, 1)' },
      );
    }
    return () => {
      entrance?.cancel();
      stopPhoto?.();
      node.close();
      if (trigger?.isConnected) {
        (trigger.disabled ? trigger.closest('article') : trigger)?.focus({ preventScroll: true });
      }
    };
  }, [selection]);

  useLayoutEffect(() => {
    dialog.current.scrollTop = 0;
    (showPayment ? paymentTitle.current : title.current).focus({ preventScroll: true });
  }, [showPayment]);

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
      <form ref={form} className="grid gap-5" onSubmit={(submission) => {
        submission.preventDefault();
        if (showPayment) void confirm();
        else goToPayment();
      }}>
        <header className="booking-dialog-heading">
          <div>
            <h2 id="booking-dialog-title" ref={title} tabIndex={-1}>{event.name}</h2>
          </div>
          <img className="booking-dialog-photo" ref={photo} src={eventPhoto(event)} alt=""/>
        </header>
        <ol className="booking-steps" aria-label="Booking progress">
          <li data-complete={showPayment} aria-current={showPayment ? undefined : 'step'}>
            <span aria-hidden="true">{showPayment ? <Check size={14}/> : '1'}</span> Review
          </li>
          <li aria-current={showPayment ? 'step' : undefined}>
            <span aria-hidden="true">2</span> Payment
          </li>
        </ol>
        {showPayment ? <DemoPayment heading={paymentTitle} tickets={tickets} ticketLabel={ticketLabel} price={event.price}/> : (
          <>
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
                <RollingNumber value={tickets}/>
                <button className="button-icon" type="button" aria-label="Add one ticket"
                  disabled={pending || blocked || tickets >= event.seats} onClick={() => changeTickets(1)}>+</button>
              </div>
              <p className="booking-total" role="status" aria-atomic="true">
                {tickets} {ticketLabel} × {formatPrice(event.price)} = <strong><RollingNumber value={tickets * event.price} format={formatPrice}/></strong>
              </p>
            </div>
          </>
        )}
        {notice && <p className="booking-problem" role="alert">{notice}</p>}
        <p role="status" className="sr-only">
          {pending && submitLabel}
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
          <button className="button-secondary" disabled={pending} type="button" onClick={showPayment ? goToReview : onClose}>
            {showPayment ? 'Back to review' : 'Go back'}
          </button>
          <button className="button button-accent" disabled={!readyToBook} type="submit">
            {pending && <span className="motion-spinner" aria-hidden="true"/>}
            <span>{submitLabel}</span>
          </button>
        </div>
      </form>
    </dialog>
  );
}
