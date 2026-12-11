import React, { useState } from 'react';

export default function EventAdminActions({ event, variant = 'card', busy, onAddSeats, onEdit, onDelete }) {
  const [seatInput, setSeatInput] = useState('');
  const seats = Number(seatInput);
  const valid = Number.isSafeInteger(seats) && seats > 0;
  const inCard = variant === 'card';

  async function submit(eventForm) {
    eventForm.preventDefault();
    if (valid && await onAddSeats(event.id, seats)) setSeatInput('');
  }

  return (
    <form className={inCard ? 'card-admin' : 'manage-actions'} onSubmit={submit}>
      <label className="seat-control">
        <span>Seats to add</span>
        <input
          type="number" min="1" step="1" aria-label={`Add seats to ${event.name}`}
          value={seatInput}
          disabled={busy}
          onChange={(input) => setSeatInput(input.target.value)}
        />
      </label>
      <button className="text-button" disabled={busy || !valid}>Add</button>
      <button type="button" className="text-button" disabled={busy} onClick={() => onEdit(event)}>Edit</button>
      <button
        type="button" className="text-button danger-text" disabled={busy}
        onClick={() => {
          if (window.confirm(`Delete “${event.name}”? Existing bookings prevent deletion.`)) onDelete(event.id);
        }}
      >
        Delete
      </button>
    </form>
  );
}
