import React, { useRef } from 'react';
import { QRCode } from 'react-qr-code';
import Icon from '../../components/Icon.jsx';
import { formatDate, formatDay, formatMonth, formatPrice } from '../../shared/format.js';
import { eventPhoto } from '../events/eventPhotography.js';
import DownloadTicketButton from './DownloadTicketButton.jsx';

export function BookingQr({ reference, large = false, qrRef }) {
  return (
    <div className="booking-pass-qr" data-large={large} aria-hidden={large ? undefined : true}>
      <QRCode ref={qrRef} value={reference} size={large ? 176 : 58} level="M" role={large ? 'img' : undefined}
        title={large ? 'QR code for the booking reference' : undefined}/>
    </div>
  );
}

export default function BookingPass({ booking, group, dark, canCancel, busy, onCancel, onView }) {
  const confirmed = booking.status === 'confirmed';
  const upcoming = group === 'upcoming';
  const qrRef = useRef(null);
  const date = <time dateTime={booking.startsAt}>{formatDate(booking.startsAt)}</time>;
  const status = <span className="booking-status" data-confirmed={confirmed}>{booking.status}</span>;
  const ticketCount = (
    <span className="booking-pass-count"><Icon name="ticket" size={15}/>{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</span>
  );

  return (
    <article className="booking-row booking-pass" id={`booking-${booking.id}`} tabIndex={-1}>
      <div className="booking-pass-body">
        <img className="booking-pass-photo" src={eventPhoto({
          code: booking.eventCode,
          category: booking.eventCategory,
          imageKey: booking.eventImageKey,
          imageAccess: booking.eventImageAccess,
        })} alt="" loading="lazy" decoding="async"/>
        <div className="booking-pass-details">
          {dark ? <div className="booking-pass-badges">{status}{ticketCount}</div> : (
            <div className="booking-pass-date">
              <span className="booking-date" aria-hidden="true">
                <span>{formatMonth(booking.startsAt).toUpperCase()}</span>
                <strong>{formatDay(booking.startsAt)}</strong>
              </span>
              {date}
            </div>
          )}
          <h2>{booking.eventName}</h2>
          <div className="booking-meta">
            {dark && <span><Icon name="calendar" size={16}/>{date}</span>}
            <span><Icon name="pin" size={16}/>{booking.venue}</span>
            {!dark && ticketCount}
          </div>
          {!dark && <div className="booking-pass-badges">{status}</div>}
          <div className="booking-bottom"><span>Total <strong>{formatPrice(booking.totalPrice)}</strong></span></div>
        </div>
      </div>
      <div className="booking-pass-stub">
        {upcoming ? <BookingQr reference={booking.id} qrRef={qrRef}/> : <span className="booking-pass-icon"><Icon name="ticket" size={26}/></span>}
        <div className="booking-pass-actions">
          {upcoming ? (
            <div className="booking-pass-primary">
              <button className="button button-accent" type="button" aria-haspopup="dialog" onClick={onView}>View pass</button>
              <DownloadTicketButton booking={booking} qrRef={qrRef} iconOnly disabled={busy}/>
            </div>
          ) : (
            <button className="button-secondary" type="button" aria-haspopup="dialog" onClick={onView}>View details</button>
          )}
          {canCancel && <button className="booking-pass-cancel" type="button" onClick={onCancel} disabled={busy}>Cancel booking</button>}
        </div>
      </div>
    </article>
  );
}
