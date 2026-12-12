import React, { useLayoutEffect, useRef, useState } from 'react';
import { PAGES } from '../../app/routes.js';
import categoryRefraction from '../../assets/category-refraction.png';
import AppLink from '../../components/AppLink.jsx';
import { EmptyState, ResourceStatus } from '../../components/Feedback.jsx';
import { DEMO_MODE } from '../../config/env.js';
import { formatPrice } from '../../shared/format.js';
import BookingDialog from './BookingDialog.jsx';
import EventCard from './EventCard.jsx';
import EventCarousel from './carousel/EventCarousel.jsx';
import EventFilters from './EventFilters.jsx';

function BookingConfirmation({ booking }) {
  const confirmation = useRef(null);
  useLayoutEffect(() => { confirmation.current.focus(); }, [booking.id]);
  return (
    <div className="booking-confirmation" ref={confirmation} tabIndex={-1} aria-labelledby="booking-confirmation-message" role="region">
      <p id="booking-confirmation-message" role="status">
        <strong>Booking confirmed!</strong>{' '}
        {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} for {booking.eventName} · {formatPrice(booking.totalPrice)}
      </p>
      <AppLink className="button button-dark" to={PAGES.bookings.path}>View my bookings</AppLink>
    </div>
  );
}

export default function DiscoverPage({ events, filters, changeFilter, resetFilters, theme, book, refreshBookingEvent }) {
  const [selection, setSelection] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const count = events.data.length;

  function completeBooking(booking) {
    setSelection(null);
    setConfirmation(booking);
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
            {count} {count === 1 ? 'event' : 'events'}
          </span>
        </div>
        {DEMO_MODE && <p className="demo-mode-notice">Demo mode · Read-only preview</p>}
        {confirmation && <BookingConfirmation booking={confirmation}/>}
        <EventFilters filters={filters} onChange={changeFilter} onReset={resetFilters} onSearch={events.reload}/>
        <ResourceStatus resource={events} label="events"/>
        {count > 0 && (
          <div className="event-grid">
            {events.data.map((event) => (
              <EventCard key={event.id} event={event} demoMode={DEMO_MODE}
                onBook={(trigger) => setSelection({ event, trigger })}/>
            ))}
          </div>
        )}
        {!count && events.status === 'ready' && (
          <EmptyState title="No plans found. Yet." description="Try a different search or check back soon for something good."/>
        )}
      </section>
      {selection && <BookingDialog selection={selection} book={book} refreshEvent={refreshBookingEvent}
        onClose={() => setSelection(null)} onBooked={completeBooking}/>}
    </>
  );
}
