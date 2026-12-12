import React, { useRef, useState } from 'react';
import { ResourceStatus } from '../../components/Feedback.jsx';
import PageTitle from '../../components/PageTitle.jsx';
import { formatDate } from '../../shared/format.js';
import { eventPhoto } from '../events/eventPhotography.js';
import EventAdminActions from './EventAdminActions.jsx';
import EventForm from './EventForm.jsx';

export default function ManagePage({ events, editing, onCancelEdit, onSave, busy, adminActions, readOnly }) {
  const [selecting, setSelecting] = useState(false);
  const [selection, setSelection] = useState([]);
  const [copyFeedback, setCopyFeedback] = useState('');
  const selectButton = useRef(null);
  const selectedEvents = events.data.filter((event) => selection.includes(event.id));

  function selectEvent(id) {
    setSelection((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);
    setCopyFeedback('');
  }

  function clearSelection() {
    setSelection([]);
    setCopyFeedback('');
    selectButton.current?.focus();
  }

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(selectedEvents.map((event) => event.code).join('\n'));
      setCopyFeedback('Event codes copied.');
    } catch {
      setCopyFeedback('Couldn’t copy the event codes.');
    }
  }

  return (
    <section className="page-section manage-section">
      <PageTitle title="Manage events" description="Create events, update listings, and manage ticket availability."/>
      {readOnly ? <p className="demo-mode-notice">This demo is read-only.</p> : (
        <EventForm key={editing?.id || 'new'} event={editing} busy={busy} onSave={onSave} onCancel={onCancelEdit}/>
      )}
      <div className="manage-list">
        <div className="manage-list-heading">
          <h2>Events <span>{events.data.length}</span></h2>
          {!readOnly && events.data.length > 0 && (
            <button ref={selectButton} className="button-secondary" type="button" aria-pressed={selecting}
              onClick={() => { setSelecting((active) => !active); clearSelection(); }}>Select events</button>
          )}
        </div>
        <ResourceStatus resource={events} label="events"/>
        {!events.data.length && events.status === 'ready' && <p className="resource-status">There are no upcoming events.</p>}
        {events.data.map((event) => (
          <article className="manage-row" key={event.id} data-selected={selecting && selection.includes(event.id)}>
            <div className="manage-row-info">
              {selecting && (
                <label className="manage-select-hit">
                  <input type="checkbox" aria-label={`Select ${event.name}`} checked={selection.includes(event.id)}
                    onChange={() => selectEvent(event.id)}/>
                </label>
              )}
              <img className="manage-cover" src={eventPhoto(event)} alt="" loading="lazy" decoding="async"/>
              <div className="manage-row-summary">
                <h3>{event.name}</h3>
                <time dateTime={event.startsAt}>{formatDate(event.startsAt)}</time>
                <span>{event.seats} {event.seats === 1 ? 'seat' : 'seats'} available</span>
              </div>
            </div>
            {!readOnly && <EventAdminActions event={event} busy={busy} {...adminActions}/>}
          </article>
        ))}
      </div>
      {selecting && selectedEvents.length > 0 && (
        <div className="event-selection-bar" role="group" aria-label="Selected events">
          <div className="event-selection-stack" aria-hidden="true">
            {selectedEvents.slice(0, 3).map((event) => <img key={event.id} src={eventPhoto(event)} alt=""/>)}
          </div>
          <p aria-live="polite">{selectedEvents.length} selected</p>
          <button className="button button-accent" type="button" onClick={copyCodes}>Copy codes</button>
          <button className="button-secondary" type="button" onClick={clearSelection}>Clear selection</button>
          <p role="status" className={copyFeedback ? 'event-selection-feedback' : 'sr-only'}>{copyFeedback}</p>
        </div>
      )}
    </section>
  );
}
