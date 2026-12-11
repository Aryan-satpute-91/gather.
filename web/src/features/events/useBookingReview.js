import { useRef, useState } from 'react';
import { errorMessage } from '../../services/client.js';
import { hasStarted } from '../../shared/format.js';

export default function useBookingReview(initialEvent, { book, refreshEvent, onBooked }) {
  const [event, setEvent] = useState(initialEvent);
  const [tickets, setTickets] = useState(1);
  const [phase, setPhase] = useState('');
  const [problem, setProblem] = useState(null);
  const inFlight = useRef(false);
  const unavailable = hasStarted(event.startsAt) || event.seats < 1 || problem?.kind === 'removed';
  const blocked = unavailable || problem?.kind === 'unknown' || problem?.kind === 'refresh';
  const pending = phase !== '';

  function changeTickets(delta) {
    if (blocked || inFlight.current) return;
    setTickets((current) => Math.max(1, Math.min(event.seats, current + delta)));
    setProblem(null);
  }

  async function loadAvailability() {
    setPhase('refreshing');
    try {
      const latest = await refreshEvent(event.id);
      setEvent(latest);
      if (hasStarted(latest.startsAt)) {
        setProblem({ kind: 'availability', message: 'This event has already started.' });
      } else if (latest.seats === 0) {
        setProblem({ kind: 'availability', message: 'This event just sold out.' });
      } else {
        const available = latest.seats === 1 ? '1 seat is' : `${latest.seats} seats are`;
        const message = latest.seats < tickets
          ? `Only ${available} available. Please update your quantity.`
          : 'Availability changed. Review the updated details before confirming.';
        setProblem({ kind: 'availability', message });
      }
    } catch (error) {
      setProblem(error.status === 404
        ? { kind: 'removed', message: 'This event is no longer available.' }
        : { kind: 'refresh', message: 'Couldn’t refresh availability. Check availability before confirming again.' });
    }
  }

  async function refreshAvailability() {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await loadAvailability();
    } finally {
      inFlight.current = false;
      setPhase('');
    }
  }

  async function confirm() {
    if (blocked || inFlight.current || tickets > event.seats) return;
    if (hasStarted(event.startsAt)) {
      setProblem({ kind: 'availability', message: 'This event has already started.' });
      return;
    }
    inFlight.current = true;
    setPhase('booking');
    setProblem(null);
    try {
      onBooked(await book(event.id, tickets));
    } catch (error) {
      const status = error.status;
      if (status === 409) {
        await loadAvailability();
      } else if (status === 404) {
        setProblem({ kind: 'removed', message: 'This event is no longer available.' });
      } else if (!status || status >= 500 || (status >= 200 && status < 300)) {
        setProblem({
          kind: 'unknown',
          message: 'We couldn’t verify whether your booking went through. Check My bookings before trying again.',
        });
      } else {
        setProblem({ kind: 'error', message: errorMessage(error) });
      }
    } finally {
      inFlight.current = false;
      setPhase('');
    }
  }

  return { event, tickets, pending, phase, problem, blocked, unavailable, changeTickets, confirm, refreshAvailability };
}
