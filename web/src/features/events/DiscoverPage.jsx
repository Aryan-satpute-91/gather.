import React from 'react';
import { EmptyState, ResourceStatus } from '../../components/Feedback.jsx';
import EventCard from './EventCard.jsx';
import EventCarousel from './carousel/EventCarousel.jsx';
import EventFilters from './EventFilters.jsx';

export default function DiscoverPage({ events, filters, changeFilter, resetFilters, theme, busy, onBook }) {
  const count = events.data.length;
  const dark = theme === 'dark';
  return (
    <>
      <EventCarousel events={events.data} theme={theme}/>
      <section className="manual-events" id="all-events" aria-labelledby="all-events-title" tabIndex={-1}>
        <div className="manual-events-heading">
          <h2 id="all-events-title">All upcoming events</h2>
          <span className="manual-event-total" aria-live="polite" aria-atomic="true">
            {count} {count === 1 ? 'event' : 'events'}
          </span>
        </div>
        <EventFilters filters={filters} onChange={changeFilter} onReset={resetFilters} grouped={dark}/>
        <ResourceStatus resource={events} label="events"/>
        {count > 0 && (
          <div className="event-grid">
            {events.data.map((event, index) => (
              <EventCard key={event.id} event={event} index={index} busy={busy} onBook={onBook} compactMetadata={dark}/>
            ))}
          </div>
        )}
        {!count && events.status === 'ready' && (
          <EmptyState title="No plans found. Yet." description="Try a different search or check back soon for something good."/>
        )}
      </section>
    </>
  );
}
