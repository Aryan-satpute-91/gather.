import React, { useLayoutEffect, useRef } from 'react';
import Icon from '../../components/Icon.jsx';
import { formatDate, formatPrice } from '../../shared/format.js';
import { BookingQr } from './BookingPass.jsx';
import DownloadTicketButton from './DownloadTicketButton.jsx';

export default function BookingPassDialog({ booking, trigger, upcoming, onClose }) {
  const dialog = useRef(null);
  const closeButton = useRef(null);
  const qrRef = useRef(null);

  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    closeButton.current.focus();
    return () => {
      node.close();
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [trigger]);

  return (
    <dialog className="booking-dialog booking-pass-dialog" ref={dialog} aria-labelledby="booking-pass-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header className="booking-dialog-heading">
        <div>
          <span className="booking-status" data-confirmed={booking.status === 'confirmed'}>{booking.status}</span>
          <h2 id="booking-pass-title">{booking.eventName}</h2>
        </div>
        <button type="button" className="button-icon" ref={closeButton} onClick={onClose} aria-label="Close pass">
          <Icon name="close"/>
        </button>
      </header>
      <div className="booking-meta">
        <span><Icon name="calendar" size={16}/><time dateTime={booking.startsAt}>{formatDate(booking.startsAt)}</time></span>
        <span><Icon name="pin" size={16}/>{booking.venue}</span>
        <span><Icon name="ticket" size={16}/>{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</span>
      </div>
      {upcoming && <BookingQr reference={booking.id} qrRef={qrRef} large/>}
      <div className="booking-pass-reference">
        <span>Booking reference</span>
        <code>{booking.id}</code>
      </div>
      <div className="booking-bottom"><span>Total <strong>{formatPrice(booking.totalPrice)}</strong></span></div>
      {upcoming && <DownloadTicketButton booking={booking} qrRef={qrRef}/>}
    </dialog>
  );
}
