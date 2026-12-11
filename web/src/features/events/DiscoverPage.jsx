import React, { useLayoutEffect, useRef, useState } from 'react';
import { PAGES } from '../../app/routes.js';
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
  const dark = theme === 'dark';

  function completeBooking(booking) {
    setSelection(null);
    setConfirmation(booking);
  }

  return (
    <>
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
        <EventFilters filters={filters} onChange={changeFilter} onReset={resetFilters}/>
        <ResourceStatus resource={events} label="events"/>
        {count > 0 && (
          <div className="event-grid">
            {events.data.map((event, index) => (
              <EventCard key={event.id} event={event} index={index} demoMode={DEMO_MODE}
                onBook={(trigger) => setSelection({ event, trigger })} compactMetadata={dark}/>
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
