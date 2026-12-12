import React, { useState } from 'react';
import AppLink from '../../components/AppLink.jsx';
import { EmptyState, ResourceStatus } from '../../components/Feedback.jsx';
import Icon from '../../components/Icon.jsx';
import PageTitle from '../../components/PageTitle.jsx';
import { formatDate, formatDay, formatMonth, formatPrice, hasStarted } from '../../shared/format.js';
import CancelBookingDialog from './CancelBookingDialog.jsx';
import SwipeBookingRow from './SwipeBookingRow.jsx';

function BookingRow({ booking, requestCancel, canCancel, busy }) {
  const confirmed = booking.status === 'confirmed';
  const askToCancel = (event) => requestCancel(booking, event.currentTarget);
  return (
    <SwipeBookingRow enabled={canCancel && !busy} onRequestCancel={askToCancel}>
      <article className="booking-row" id={`booking-${booking.id}`} tabIndex={-1}>
        <div className="booking-date" aria-hidden="true">
          <span>{formatMonth(booking.startsAt).toUpperCase()}</span>
          <strong>{formatDay(booking.startsAt)}</strong>
        </div>
        <div className="booking-main">
          <div className="booking-top">
            <div>
              <h3>{booking.eventName}</h3>
            </div>
            <span className={`status status-${confirmed ? 'confirmed' : 'cancelled'}`}>{booking.status}</span>
          </div>
          <div className="booking-meta">
            <span><Icon name="calendar" size={14}/>{formatDate(booking.startsAt)}</span>
            <span><Icon name="pin" size={14}/>{booking.venue}</span>
            <span><Icon name="ticket" size={14}/>{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</span>
          </div>
          <div className="booking-bottom">
            <span>Total <strong>{formatPrice(booking.totalPrice)}</strong></span>
            {canCancel && (
              <button className="text-button danger-text" type="button" onClick={askToCancel} disabled={busy}>
                Cancel booking
              </button>
            )}
          </div>
        </div>
      </article>
    </SwipeBookingRow>
  );
}

export default function BookingsPage({ bookings, onCancel, busy, readOnly }) {
  const loading = bookings.status === 'loading';
  const [cancellation, setCancellation] = useState(null);
  return (
    <section className="page-section">
      <PageTitle title="My bookings" description="View your tickets, booking totals, and cancellations."/>
      {readOnly && <p className="demo-mode-notice">This demo is read-only.</p>}
      <ResourceStatus resource={bookings} label="bookings" quietLoading/>
      <div className="booking-list" aria-busy={loading}>
        {loading && bookings.data.length === 0 && [0, 1].map((index) => (
          <div className="booking-row booking-row-skeleton" aria-hidden="true" key={index}>
            <div className="booking-date skeleton-block"/>
            <div className="booking-main">
              <div className="skeleton-line skeleton-block"/>
              <div className="skeleton-line skeleton-block"/>
              <div className="skeleton-line skeleton-block"/>
            </div>
          </div>
        ))}
        {bookings.data.map((booking) => (
          <BookingRow key={booking.id} booking={booking} busy={busy}
            canCancel={Boolean(onCancel) && booking.status === 'confirmed' && !hasStarted(booking.startsAt)}
            requestCancel={(item, trigger) => setCancellation({ booking: item, trigger })}/>
        ))}
      </div>
      {bookings.status === 'ready' && !bookings.data.length && (
        <EmptyState title="You haven’t booked any events yet." description="Browse upcoming events to find tickets.">
          <AppLink className="button button-dark" to="/#all-events">Explore events <Icon name="arrow" size={16}/></AppLink>
        </EmptyState>
      )}
      {cancellation && <CancelBookingDialog selection={cancellation} onCancel={onCancel} onClose={() => setCancellation(null)}/>}
    </section>
  );
}
