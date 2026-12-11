import React from 'react';
import { ResourceStatus } from '../../components/Feedback.jsx';
import PageTitle from '../../components/PageTitle.jsx';
import { formatDate } from '../../shared/format.js';
import EventAdminActions from './EventAdminActions.jsx';
import EventForm from './EventForm.jsx';

export default function ManagePage({ events, editing, onCancelEdit, onSave, busy, adminActions, readOnly }) {
  return (
    <section className="page-section">
      <PageTitle eyebrow="FOR THE HOSTS" title="Make it happen." description="Give people something to put on their calendar."/>
      {readOnly ? <p className="demo-mode-notice">Demo mode · Read-only preview</p> : (
        <EventForm key={editing?.id || 'new'} event={editing} busy={busy} onSave={onSave} onCancel={onCancelEdit}/>
      )}
      <div className="manage-list">
        <h3>Live events <span>{events.data.length}</span></h3>
        <ResourceStatus resource={events} label="events"/>
        {!events.data.length && events.status === 'ready' && <p className="resource-status">There are no upcoming events.</p>}
        {events.data.map((event) => (
          <div className="manage-row" key={event.id}>
            <div><strong>{event.name}</strong><span>{formatDate(event.startsAt)} · {event.seats} seats</span></div>
            {!readOnly && <EventAdminActions event={event} busy={busy} {...adminActions}/>}
          </div>
        ))}
      </div>
    </section>
  );
}
