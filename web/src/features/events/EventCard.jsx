import React from 'react';
import Icon from '../../components/Icon.jsx';
import { formatDate, formatPrice, hasStarted } from '../../shared/format.js';
import { eventPhoto } from './eventPhotography.js';

function EventCover({ event, index, compactMetadata }) {
  return (
    <div className="event-cover">
      <img className="event-cover-photo" src={eventPhoto(event)} alt="" loading="lazy" decoding="async"/>
      <div className="cover-top">
        <span className="category-pill">{event.category.toUpperCase()}</span>
        <span className="cover-mark">G<span>.</span></span>
      </div>
      {!compactMetadata && (
        <div className="cover-caption">
          <span>GATHERING NO. {String(index + 1).padStart(2, '0')}</span>
          <span>{event.code}</span>
        </div>
      )}
    </div>
  );
}

export default function EventCard({ event, index, onBook, demoMode, compactMetadata = false }) {
  const started = hasStarted(event.startsAt);
  const soldOut = event.seats < 1;
  const unavailable = started || soldOut || demoMode;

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
          <button className="button button-accent" type="button" aria-haspopup="dialog" disabled={unavailable}
            onClick={(click) => onBook(click.currentTarget)}>
            {started ? 'Event started' : soldOut ? 'Sold out' : demoMode ? 'Demo mode' : 'Book tickets'}
            {!unavailable && <Icon name="arrow" size={15}/>}
          </button>
        </div>
      </div>
    </article>
  );
}
