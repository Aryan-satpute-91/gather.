import React, { useId, useState } from 'react';
import CategorySelect from '../events/CategorySelect.jsx';
import { eventDraft } from '../events/eventFields.js';

export default function EventForm({ event, busy, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => eventDraft(event));
  const feedbackId = useId();
  const invalidPrice = draft.price !== '' && Number(draft.price) < 0;
  const invalidSeats = draft.seats !== '' && (!Number.isSafeInteger(Number(draft.seats)) || Number(draft.seats) < 0);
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
          <h3>{event ? 'Edit event' : 'Create an event'}</h3>
        </div>
        {event && <button type="button" className="text-button" disabled={busy} onClick={onCancel}>Cancel edit</button>}
      </div>
      <fieldset className="form-grid" disabled={busy}>
        <label>Event name<input required {...field('name')}/></label>
        <label>Event code
          <input required value={draft.code} onChange={(input) => change('code', input.target.value.toUpperCase())}/>
        </label>
        <label>Venue<input required {...field('venue')}/></label>
        <label>Category<CategorySelect value={draft.category} onChange={(value) => change('category', value)}/></label>
        <label>Date &amp; time<input required type="datetime-local" {...field('startsAt')}/></label>
        <label>Ticket price
          <input required type="number" min="0" step="0.01" aria-invalid={invalidPrice || undefined}
            aria-describedby={invalidPrice ? `${feedbackId}-price` : undefined} {...field('price')}/>
          {invalidPrice && <span className="input-feedback" id={`${feedbackId}-price`}>Enter a price of zero or more.</span>}
        </label>
        <label>Available seats
          <input required type="number" min="0" step="1" aria-invalid={invalidSeats || undefined}
            aria-describedby={invalidSeats ? `${feedbackId}-seats` : undefined} {...field('seats')}/>
          {invalidSeats && <span className="input-feedback" id={`${feedbackId}-seats`}>Enter zero or a positive whole number.</span>}
        </label>
      </fieldset>
      <button className="button button-dark" disabled={busy}>
        {event ? 'Save changes' : 'Publish event'}
      </button>
    </form>
  );
}
