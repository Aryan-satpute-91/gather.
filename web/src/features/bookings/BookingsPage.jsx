import React, { useRef, useState } from 'react';
import AppLink from '../../components/AppLink.jsx';
import { EmptyState, ResourceStatus } from '../../components/Feedback.jsx';
import Icon from '../../components/Icon.jsx';
import PageTitle from '../../components/PageTitle.jsx';
import { formatDate, formatDay, formatMonth, formatPrice, hasStarted } from '../../shared/format.js';
import BookingPass from './BookingPass.jsx';
import BookingPassDialog from './BookingPassDialog.jsx';
import CancelBookingDialog from './CancelBookingDialog.jsx';
import SwipeBookingRow from './SwipeBookingRow.jsx';

const BOOKING_FILTERS = [
  { id: 'upcoming', label: 'Upcoming', empty: 'No upcoming bookings' },
  { id: 'past', label: 'Past', empty: 'No past bookings' },
  { id: 'cancelled', label: 'Cancelled', empty: 'No cancelled bookings' },
];

function bookingGroup(booking) {
  if (booking.status === 'cancelled') return 'cancelled';
  return hasStarted(booking.startsAt) ? 'past' : 'upcoming';
}

function BookingRow({ booking, requestCancel, requestPass, canCancel, busy, dark }) {
  const confirmed = booking.status === 'confirmed';
  const askToCancel = (event) => requestCancel(booking, event.currentTarget);
  return (
    <SwipeBookingRow enabled={canCancel && !busy} onRequestCancel={askToCancel}>
      {dark ? (
        <BookingPass booking={booking} group={bookingGroup(booking)} canCancel={canCancel} busy={busy}
          onCancel={askToCancel} onView={(event) => requestPass(booking.id, event.currentTarget)}/>
      ) : <article className="booking-row" id={`booking-${booking.id}`} tabIndex={-1}>
        <div className="booking-date" aria-hidden="true">
          <span>{formatMonth(booking.startsAt).toUpperCase()}</span>
          <strong>{formatDay(booking.startsAt)}</strong>
        </div>
        <div className="booking-top">
          <h2>{booking.eventName}</h2>
          <span className="booking-status" data-confirmed={confirmed}>{booking.status}</span>
        </div>
        <div className="booking-meta">
          <span><Icon name="calendar" size={16}/><time dateTime={booking.startsAt}>{formatDate(booking.startsAt)}</time></span>
          <span><Icon name="pin" size={16}/>{booking.venue}</span>
          <span><Icon name="ticket" size={16}/>{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</span>
        </div>
        <div className="booking-bottom">
          <span>Total <strong>{formatPrice(booking.totalPrice)}</strong></span>
          {canCancel && (
            <button className="button-danger booking-cancel" type="button" onClick={askToCancel} disabled={busy}>
              Cancel booking
            </button>
          )}
        </div>
      </article>}
    </SwipeBookingRow>
  );
}

export default function BookingsPage({ bookings, onCancel, busy, readOnly, dark, hash }) {
  const loading = bookings.status === 'loading';
  const [cancellation, setCancellation] = useState(null);
  const [selected, setSelected] = useState(null);
  const [pass, setPass] = useState(null);
  const activeFilter = useRef(null);
  const linkedBooking = dark && hash ? bookings.data.find((booking) => hash === `#booking-${booking.id}`) : null;
  const group = selected && selected.hash === hash ? selected.group : linkedBooking ? bookingGroup(linkedBooking) : 'upcoming';
  const visibleBookings = dark ? bookings.data.filter((booking) => bookingGroup(booking) === group) : bookings.data;
  const upcomingCount = dark ? bookings.data.filter((booking) => bookingGroup(booking) === 'upcoming').length : 0;
  const activePass = dark && pass && bookings.data.find((booking) => booking.id === pass.id);
  const noBookings = bookings.data.length === 0;
  const emptyTitle = noBookings ? 'You haven’t booked any events yet.' : BOOKING_FILTERS.find((filter) => filter.id === group)?.empty;
  return (
    <section className={`page-section${dark ? ' bookings-page-dark' : ''}`}>
      <PageTitle title="My bookings" description="View your tickets, booking totals, and cancellations."/>
      {readOnly && <p className="demo-mode-notice">This demo is read-only.</p>}
      <ResourceStatus resource={bookings} label="bookings" quietLoading/>
      {dark && (
        <div className="booking-filters" role="group" aria-label="Filter bookings">
          {BOOKING_FILTERS.map((filter) => (
            <button type="button" key={filter.id} aria-pressed={group === filter.id}
              ref={group === filter.id ? activeFilter : undefined} onClick={() => setSelected({ group: filter.id, hash })}>
              {filter.label}
              {filter.id === 'upcoming' && !loading && <span>{upcomingCount}</span>}
            </button>
          ))}
        </div>
      )}
      <div className="booking-list" aria-busy={loading}>
        {loading && bookings.data.length === 0 && [0, 1].map((index) => (
          <div className="booking-row booking-row-skeleton" aria-hidden="true" key={index}>
            <div className="booking-date skeleton-block"/>
            <div className="booking-placeholder">
              <div className="skeleton-line skeleton-block"/>
              <div className="skeleton-line skeleton-block"/>
              <div className="skeleton-line skeleton-block"/>
            </div>
          </div>
        ))}
        {visibleBookings.map((booking) => (
          <BookingRow key={booking.id} booking={booking} busy={busy} dark={dark}
            canCancel={Boolean(onCancel) && booking.status === 'confirmed' && !hasStarted(booking.startsAt)}
            requestCancel={(item, trigger) => setCancellation({ booking: item, trigger })}
            requestPass={(id, trigger) => setPass({ id, trigger })}/>
        ))}
      </div>
      {bookings.status === 'ready' && !visibleBookings.length && (
        <EmptyState title={emptyTitle} description={noBookings || group === 'upcoming' ? 'Browse upcoming events to find tickets.' : undefined}>
          {(noBookings || group === 'upcoming') && (
            <AppLink className="button button-dark" to="/#all-events">Explore events <Icon name="arrow" size={16}/></AppLink>
          )}
        </EmptyState>
      )}
      {cancellation && <CancelBookingDialog selection={cancellation} onCancel={onCancel}
        successFocus={dark ? activeFilter : undefined} onClose={() => setCancellation(null)}/>}
      {activePass && <BookingPassDialog booking={activePass} trigger={pass.trigger}
        upcoming={bookingGroup(activePass) === 'upcoming'} onClose={() => setPass(null)}/>}
    </section>
  );
}
