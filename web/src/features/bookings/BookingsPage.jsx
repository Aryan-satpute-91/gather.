import React, { useRef, useState } from 'react';
import AppLink from '../../components/AppLink.jsx';
import { EmptyState, ResourceStatus } from '../../components/Feedback.jsx';
import Icon from '../../components/Icon.jsx';
import PageTitle from '../../components/PageTitle.jsx';
import { hasStarted } from '../../shared/format.js';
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

function BookingRow({ booking, group, requestCancel, requestPass, canCancel, busy, dark }) {
  const askToCancel = (event) => requestCancel(booking, event.currentTarget);
  return (
    <SwipeBookingRow enabled={canCancel && !busy} onRequestCancel={askToCancel}>
      <BookingPass booking={booking} group={group} dark={dark} canCancel={canCancel} busy={busy}
        onCancel={askToCancel} onView={(event) => requestPass(booking.id, event.currentTarget)}/>
    </SwipeBookingRow>
  );
}

export default function BookingsPage({ bookings, onCancel, busy, readOnly, dark, hash }) {
  const loading = bookings.status === 'loading';
  const [cancellation, setCancellation] = useState(null);
  const [selected, setSelected] = useState(null);
  const [pass, setPass] = useState(null);
  const activeFilter = useRef(null);
  const linkedBooking = hash ? bookings.data.find((booking) => hash === `#booking-${booking.id}`) : null;
  const group = selected && selected.hash === hash ? selected.group : linkedBooking ? bookingGroup(linkedBooking) : 'upcoming';
  const visibleBookings = bookings.data.filter((booking) => bookingGroup(booking) === group);
  const upcomingCount = bookings.data.filter((booking) => bookingGroup(booking) === 'upcoming').length;
  const activePass = pass && bookings.data.find((booking) => booking.id === pass.id);
  const noBookings = bookings.data.length === 0;
  const emptyTitle = noBookings ? 'You haven’t booked any events yet.' : BOOKING_FILTERS.find((filter) => filter.id === group)?.empty;
  return (
    <section className="page-section">
      <PageTitle title="My bookings" description="View your tickets, booking totals, and cancellations."/>
      {readOnly && <p className="demo-mode-notice">This demo is read-only.</p>}
      <ResourceStatus resource={bookings} label="bookings" quietLoading/>
      <div className="booking-filters" role="group" aria-label="Filter bookings">
        {BOOKING_FILTERS.map((filter) => (
          <button type="button" key={filter.id} aria-pressed={group === filter.id}
            ref={group === filter.id ? activeFilter : undefined} onClick={() => setSelected({ group: filter.id, hash })}>
            {filter.label}
            {filter.id === 'upcoming' && !loading && <span>{upcomingCount}</span>}
          </button>
        ))}
      </div>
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
          <BookingRow key={booking.id} booking={booking} group={group} busy={busy} dark={dark}
            canCancel={Boolean(onCancel) && booking.status === 'confirmed' && group === 'upcoming'}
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
        successFocus={activeFilter} onClose={() => setCancellation(null)}/>}
      {activePass && <BookingPassDialog booking={activePass} trigger={pass.trigger}
        upcoming={bookingGroup(activePass) === 'upcoming'} onClose={() => setPass(null)}/>}
    </section>
  );
}
