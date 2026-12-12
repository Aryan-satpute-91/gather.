import React from 'react';
import { QRCode } from 'react-qr-code';
import Icon from '../../components/Icon.jsx';
import { formatDate, formatPrice } from '../../shared/format.js';
import { eventPhoto } from '../events/eventPhotography.js';

export function BookingQr({ reference, large = false }) {
  return (
    <div className="booking-pass-qr" data-large={large} aria-hidden={large ? undefined : true}>
      <QRCode value={reference} size={large ? 176 : 58} level="M" role={large ? 'img' : undefined}
        title={large ? 'QR code for the booking reference' : undefined}/>
    </div>
  );
}

export default function BookingPass({ booking, group, canCancel, busy, onCancel, onView }) {
  const confirmed = booking.status === 'confirmed';
  const upcoming = group === 'upcoming';

  return (
    <article className="booking-row booking-pass" id={`booking-${booking.id}`} tabIndex={-1}>
      <div className="booking-pass-body">
        <img className="booking-pass-photo" src={eventPhoto({
          code: booking.eventCode,
          category: booking.eventCategory,
          imageKey: booking.eventImageKey,
        })} alt="" loading="lazy" decoding="async"/>
        <div className="booking-pass-details">
          <div className="booking-pass-badges">
            <span className="booking-status" data-confirmed={confirmed}>{booking.status}</span>
            <span className="booking-pass-count"><Icon name="ticket" size={15}/>{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</span>
          </div>
          <h2>{booking.eventName}</h2>
          <div className="booking-meta">
            <span><Icon name="calendar" size={16}/><time dateTime={booking.startsAt}>{formatDate(booking.startsAt)}</time></span>
            <span><Icon name="pin" size={16}/>{booking.venue}</span>
          </div>
          <div className="booking-bottom"><span>Total <strong>{formatPrice(booking.totalPrice)}</strong></span></div>
        </div>
      </div>
      <div className="booking-pass-stub">
        {upcoming ? <BookingQr reference={booking.id}/> : <span className="booking-pass-icon"><Icon name="ticket" size={26}/></span>}
        <div className="booking-pass-actions">
          <button className={upcoming ? 'button button-accent' : 'button-secondary'} type="button"
            aria-haspopup="dialog" onClick={onView}>
            {upcoming ? 'View pass' : 'View details'}
          </button>
          {canCancel && <button className="booking-pass-cancel" type="button" onClick={onCancel} disabled={busy}>Cancel booking</button>}
        </div>
      </div>
    </article>
  );
}
