import React from 'react';
import Icon from '../../components/Icon.jsx';
import RollingNumber from '../../components/RollingNumber.jsx';
import InteractiveHoverButton from '../../components/ui/InteractiveHoverButton.jsx';
import { formatDate, formatPrice, hasStarted } from '../../shared/format.js';
import { cardSpotlightHandlers } from './cardSpotlight.js';
import { eventPhoto } from './eventPhotography.js';

function EventCover({ event }) {
  return (
    <div className="event-cover">
      <img className="event-cover-photo" src={eventPhoto(event)} alt="" loading="lazy" decoding="async"/>
      <div className="cover-top">
        <span className="category-pill">{event.category.toUpperCase()}</span>
        <span className="cover-mark">G<span>.</span></span>
      </div>
    </div>
  );
}

export default function EventCard({ event, onBook, demoMode }) {
  const started = hasStarted(event.startsAt);
  const soldOut = event.seats < 1;
  const unavailable = started || soldOut || demoMode;

  return (
    <article className="event-card spotlight-card" id={`event-${event.id}`} data-category={event.category}
      tabIndex={-1} {...cardSpotlightHandlers}>
      <EventCover event={event}/>
      <div className="event-content">
        <div className="event-date"><Icon name="calendar" size={15}/><span>{formatDate(event.startsAt)}</span></div>
        <h3>{event.name}</h3>
        <div className="event-venue"><Icon name="pin" size={15}/>{event.venue}</div>
        <div className="event-bottom">
          <div><strong>{formatPrice(event.price)}</strong><span> per ticket</span></div>
          <span className={event.seats < 5 ? 'seats low' : 'seats'}>
            {event.seats < 1 ? 'Sold out' : <><RollingNumber value={event.seats}/> left</>}
          </span>
        </div>
        <div className="event-actions">
          <InteractiveHoverButton aria-haspopup="dialog" disabled={unavailable}
            onClick={(click) => onBook(click.currentTarget)}>
            {started ? 'Event started' : soldOut ? 'Sold out' : demoMode ? 'Demo mode' : 'Book tickets'}
          </InteractiveHoverButton>
        </div>
      </div>
    </article>
  );
}
