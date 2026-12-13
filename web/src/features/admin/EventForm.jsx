import React, { useEffect, useId, useRef, useState } from 'react';
import CategorySelect from '../events/CategorySelect.jsx';
import { eventDraft } from '../events/eventFields.js';
import EventImageField from './EventImageField.jsx';

export default function EventForm({ event, busy, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => eventDraft(event));
  const [imageError, setImageError] = useState('');
  const [codeError, setCodeError] = useState('');
  const heading = useRef(null);
  const codeInput = useRef(null);
  const feedbackId = useId();
  const invalidPrice = draft.price !== '' && Number(draft.price) < 0;
  const invalidSeats = draft.seats !== '' && (!Number.isSafeInteger(Number(draft.seats)) || Number(draft.seats) < 0);
  const change = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const field = (key) => ({
    value: draft[key],
    onChange: (input) => change(key, input.target.value),
  });

  useEffect(() => { if (event) heading.current?.focus(); }, [event]);
  useEffect(() => { if (codeError && !busy) codeInput.current?.focus(); }, [codeError, busy]);

  function handleSaveError(error) {
    if (error.code !== 'event_code_taken') return false;
    setCodeError(error.message);
    return true;
  }

  function changeImage(image, error = '') {
    change('image', image);
    setImageError(error);
  }

  async function submit(submission) {
    submission.preventDefault();
    if (imageError || codeError || invalidPrice || invalidSeats) return;
    if (await onSave(event?.id, draft, handleSaveError)) {
      if (event) onCancel();
      else setDraft(eventDraft());
    }
  }

  return (
    <form className="admin-form" onSubmit={submit}>
      <div className="admin-form-head">
        <h2 ref={heading} tabIndex={-1}>{event ? 'Edit event' : 'Create an event'}</h2>
        {event && <button type="button" className="button-secondary" disabled={busy} onClick={onCancel}>Cancel edit</button>}
      </div>
      <fieldset className="form-grid" disabled={busy}>
        <label>Event name<input required {...field('name')}/></label>
        <label>Event code
          <input ref={codeInput} required value={draft.code} aria-invalid={Boolean(codeError) || undefined}
            aria-describedby={codeError ? `${feedbackId}-code` : undefined} onChange={(input) => {
              setCodeError('');
              change('code', input.target.value.toUpperCase());
            }}/>
          {codeError && <span className="input-feedback" id={`${feedbackId}-code`} role="alert">{codeError}</span>}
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
        <EventImageField draft={draft} event={event} error={imageError} onChange={changeImage}/>
      </fieldset>
      <button className="button button-dark" disabled={busy || Boolean(imageError)}>
        {event ? 'Save changes' : 'Publish event'}
      </button>
    </form>
  );
}
