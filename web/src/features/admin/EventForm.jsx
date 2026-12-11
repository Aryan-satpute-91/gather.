import React, { useState } from 'react';
import Icon from '../../components/Icon.jsx';
import CategorySelect from '../events/CategorySelect.jsx';
import { eventDraft } from '../events/eventFields.js';

export default function EventForm({ event, busy, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => eventDraft(event));
  const change = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const field = (key) => ({
    value: draft[key],
    onChange: (input) => change(key, input.target.value),
  });

  async function submit(submission) {
    submission.preventDefault();
    if (await onSave(event?.id, draft)) {
      if (event) onCancel();
      else setDraft(eventDraft());
    }
  }

  return (
    <form className="admin-form" onSubmit={submit}>
      <div className="admin-form-head">
        <div>
          <span className="eyebrow">{event ? 'UPDATE DETAILS' : 'NEW GATHERING'}</span>
          <h3>{event ? 'Edit event' : 'Create an event'}</h3>
        </div>
        {event && <button type="button" className="text-button" disabled={busy} onClick={onCancel}>Cancel edit</button>}
      </div>
      <fieldset className="form-grid" disabled={busy}>
        <label>Event name<input required {...field('name')} placeholder="A night to remember"/></label>
        <label>Event code
          <input required value={draft.code} onChange={(input) => change('code', input.target.value.toUpperCase())} placeholder="GTHR-001"/>
        </label>
        <label>Venue<input required {...field('venue')} placeholder="The Garden Room"/></label>
        <label>Category<CategorySelect value={draft.category} onChange={(value) => change('category', value)}/></label>
        <label>Date &amp; time<input required type="datetime-local" {...field('startsAt')}/></label>
        <label>Ticket price<input required type="number" min="0" step="0.01" {...field('price')} placeholder="25.00"/></label>
        <label>Available seats<input required type="number" min="0" step="1" {...field('seats')} placeholder="80"/></label>
      </fieldset>
      <button className="button button-dark" disabled={busy}>
        {event ? 'Save changes' : 'Publish event'}<Icon name="arrow" size={16}/>
      </button>
    </form>
  );
}
