import React, { useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { formatDate, formatPrice, hasStarted } from '../../shared/format.js';

const COVERS = [
  { color: 'plum', glyph: '✳' },
  { color: 'amber', glyph: '◉' },
  { color: 'green', glyph: '✦' },
  { color: 'blue', glyph: '〰' },
  { color: 'rose', glyph: '✷' },
];

function EventCover({ event, index, compactMetadata }) {
  const { color, glyph } = COVERS[index % COVERS.length];
  return (
    <div className={`event-cover cover-${color}`}>
      <div className="cover-top">
        <span className="category-pill">{event.category.toUpperCase()}</span>
        <span className="cover-mark">G<span>.</span></span>
      </div>
      <div className="cover-glyph" aria-hidden="true">{glyph}</div>
      {!compactMetadata && (
        <div className="cover-caption">
          <span>GATHERING NO. {String(index + 1).padStart(2, '0')}</span>
          <span>{event.code}</span>
        </div>
      )}
    </div>
  );
}

export default function EventCard({ event, index, onBook, busy, compactMetadata = false }) {
  const [quantity, setQuantity] = useState(1);
  const started = hasStarted(event.startsAt);
  const max = Math.max(1, event.seats);
  const tickets = Math.min(max, quantity);
  const unavailable = busy || event.seats < 1 || started;

  return (
    <article className="event-card" id={`event-${event.id}`} tabIndex={-1}>
      <EventCover event={event} index={index} compactMetadata={compactMetadata}/>
      <div className="event-content">
        <div className="event-date"><Icon name="calendar" size={15}/><span>{formatDate(event.startsAt)}</span></div>
        <h3>{event.name}</h3>
        <div className="event-venue"><Icon name="pin" size={15}/>{event.venue}</div>
        {compactMetadata && <p className="event-code">Event code: {event.code}</p>}
        <div className="event-bottom">
          <div><strong>{formatPrice(event.price)}</strong><span> per ticket</span></div>
          <span className={event.seats < 5 ? 'seats low' : 'seats'}>
            {event.seats < 1 ? 'Sold out' : `${event.seats} left`}
          </span>
        </div>
        <div className="event-actions">
          <div className="quantity">
            <button className="button-icon" type="button" aria-label="Remove one ticket" disabled={unavailable || tickets <= 1} onClick={() => setQuantity(tickets - 1)}>−</button>
            <span aria-live="polite" aria-atomic="true">{tickets}</span>
            <button className="button-icon" type="button" aria-label="Add one ticket" disabled={unavailable || tickets >= max} onClick={() => setQuantity(tickets + 1)}>+</button>
          </div>
          <button className="button button-accent" disabled={unavailable} onClick={() => onBook(event.id, tickets)}>
            {started ? 'Started' : event.seats < 1 ? 'Sold out' : 'Book tickets'}<Icon name="arrow" size={15}/>
          </button>
        </div>
      </div>
    </article>
  );
}
