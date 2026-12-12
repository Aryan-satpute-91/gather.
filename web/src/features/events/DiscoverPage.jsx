import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PAGES } from '../../app/routes.js';
import categoryRefraction from '../../assets/category-refraction.png';
import AppLink from '../../components/AppLink.jsx';
import { EmptyState, ResourceStatus } from '../../components/Feedback.jsx';
import Icon from '../../components/Icon.jsx';
import RollingNumber from '../../components/RollingNumber.jsx';
import { DEMO_MODE } from '../../config/env.js';
import { formatPrice } from '../../shared/format.js';
import BookingDialog from './BookingDialog.jsx';
import EventCard from './EventCard.jsx';
import EventCarousel from './carousel/EventCarousel.jsx';
import EventFilters from './EventFilters.jsx';

function BookingConfirmation({ booking, onDismiss }) {
  const confirmation = useRef(null);
  useLayoutEffect(() => { confirmation.current.focus({ preventScroll: true }); }, []);
  return createPortal(
    <div className="booking-confirmation" ref={confirmation} tabIndex={-1} aria-labelledby="booking-confirmation-message" role="region"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onDismiss();
      }}>
      <span className="booking-confirmation-check" aria-hidden="true">
        <Icon name="check" size={20}/>
        {[[-26, -20], [0, -31], [26, -20], [30, 12], [7, 29], [-24, 19]].map(([x, y]) => (
          <span key={x} className="booking-particle" style={{ '--particle-x': `${x}px`, '--particle-y': `${y}px` }}/>
        ))}
      </span>
      <p id="booking-confirmation-message" role="status">
        <strong>Booking confirmed!</strong>{' '}
        {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} for {booking.eventName}, {formatPrice(booking.totalPrice)}
      </p>
      <button className="button-icon booking-confirmation-dismiss" type="button" onClick={onDismiss} aria-label="Dismiss confirmation">
        <Icon name="close" size={16}/>
      </button>
      <AppLink className="button button-accent" to={PAGES.bookings.path}>View my bookings</AppLink>
    </div>,
    document.body,
  );
}

function EventCardSkeleton() {
  return (
    <div className="event-card event-card-skeleton" aria-hidden="true">
      <div className="event-cover skeleton-block"/>
      <div className="event-content">
        <div className="skeleton-line skeleton-block"/>
        <div className="skeleton-line skeleton-block"/>
        <div className="skeleton-line skeleton-block"/>
        <div className="skeleton-action skeleton-block"/>
      </div>
    </div>
  );
}

export default function DiscoverPage({ events, filters, changeFilter, resetFilters, theme, book, refreshBookingEvent }) {
  const [selection, setSelection] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const count = events.data.length;
  const loading = events.status === 'loading';
  const filtered = Object.values(filters).some((value) => value.trim() !== '');

  function reviewBooking(event, trigger) {
    const photo = trigger.closest('.event-card')?.querySelector('.event-cover-photo');
    setSelection({
      event, trigger,
      triggerBounds: trigger.getBoundingClientRect(),
      photoBounds: photo?.complete && photo.naturalWidth > 0 ? photo.getBoundingClientRect() : null,
    });
  }

  function completeBooking(booking) {
    setConfirmation({ booking, trigger: selection.trigger });
    setSelection(null);
  }

  function dismissConfirmation() {
    const { trigger } = confirmation;
    const target = trigger.isConnected ? (trigger.disabled ? trigger.closest('article') : trigger) : null;
    (target ?? document.getElementById('all-events'))?.focus({ preventScroll: true });
    setConfirmation(null);
  }

  return (
    <>
      <svg className="absolute" width="0" height="0" aria-hidden="true" focusable="false">
        <filter id="event-badge-refraction" x="0" y="0" width="1" height="1"
          primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
          {/* The red and green channels bend the sampled photo inward along the pill's rim. */}
          <feImage href={categoryRefraction} x="0" y="0" width="1" height="1"
            preserveAspectRatio="none" result="lens"/>
          <feDisplacementMap in="SourceGraphic" in2="lens" scale=".30" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
      </svg>
      <EventCarousel events={events.data} theme={theme}/>
      <section className="manual-events" id="all-events" aria-labelledby="all-events-title" tabIndex={-1}>
        <div className="manual-events-heading">
          <h2 id="all-events-title">All upcoming events</h2>
          <span className="manual-event-total" aria-live="polite" aria-atomic="true">
            {loading && count > 0 && <span className="motion-spinner" aria-hidden="true"/>}
            {loading && count === 0 ? <span aria-hidden="true">Loading events…</span> : (
              <span><RollingNumber value={count}/> {count === 1 ? 'event' : 'events'}</span>
            )}
          </span>
        </div>
        {DEMO_MODE && <p className="demo-mode-notice">This demo is read-only.</p>}
        <EventFilters filters={filters} onChange={changeFilter} onReset={resetFilters} onSearch={events.reload}/>
        <ResourceStatus resource={events} label="events" quietLoading/>
        {(count > 0 || loading) && (
          <div className="event-grid" aria-busy={loading}>
            {count === 0
              ? Array.from({ length: 4 }, (_, index) => <EventCardSkeleton key={index}/>)
              : events.data.map((event) => (
                <EventCard key={event.id} event={event} demoMode={DEMO_MODE}
                  onBook={(trigger) => reviewBooking(event, trigger)}/>
              ))}
          </div>
        )}
        {!count && events.status === 'ready' && (
          <EmptyState
            title={filtered ? 'No events match your filters.' : 'No upcoming events.'}
            description={filtered ? 'Try another search or clear the filters.' : 'Check back for new listings.'}/>
        )}
      </section>
      {selection && <BookingDialog selection={selection} book={book} refreshEvent={refreshBookingEvent}
        onClose={() => setSelection(null)} onBooked={completeBooking}/>}
      {confirmation && <BookingConfirmation key={confirmation.booking.id} booking={confirmation.booking}
        onDismiss={dismissConfirmation}/>}
    </>
  );
}
