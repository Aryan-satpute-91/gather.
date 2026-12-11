import React from 'react';
import AppLink from '../../components/AppLink.jsx';
import { EmptyState, ResourceStatus } from '../../components/Feedback.jsx';
import Icon from '../../components/Icon.jsx';
import PageTitle from '../../components/PageTitle.jsx';
import { formatDate, formatDay, formatMonth, formatPrice, hasStarted } from '../../shared/format.js';

function BookingRow({ booking, onCancel, busy }) {
  const confirmed = booking.status === 'confirmed';
  return (
    <article className="booking-row">
      <div className="booking-date" aria-hidden="true">
        <span>{formatMonth(booking.startsAt).toUpperCase()}</span>
        <strong>{formatDay(booking.startsAt)}</strong>
      </div>
      <div className="booking-main">
        <div className="booking-top">
          <div>
            <span className="eyebrow">{confirmed ? 'YOU’RE GOING' : 'BOOKING CANCELLED'}</span>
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
          {onCancel && confirmed && !hasStarted(booking.startsAt) && (
            <button className="text-button danger-text" onClick={() => onCancel(booking.id)} disabled={busy}>
              Cancel booking
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function BookingsPage({ bookings, onCancel, busy, readOnly }) {
  return (
    <section className="page-section">
      <PageTitle eyebrow="YOUR PLANS" title="My bookings." description="Everything you’re looking forward to, all in one place."/>
      {readOnly && <p className="demo-mode-notice">Demo mode · Read-only preview</p>}
      <ResourceStatus resource={bookings} label="bookings"/>
      <div className="booking-list">
        {bookings.data.map((booking) => <BookingRow key={booking.id} booking={booking} busy={busy} onCancel={onCancel}/>)}
      </div>
      {bookings.status === 'ready' && !bookings.data.length && (
        <EmptyState icon="ticket" title="Your calendar has room." description="Find an event that feels like you and make a plan.">
          <AppLink className="button button-dark" to="/#all-events">Explore events <Icon name="arrow" size={16}/></AppLink>
        </EmptyState>
      )}
    </section>
  );
}
