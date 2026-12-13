import { useRef, useState } from 'react';
import { errorMessage } from '../../services/client.js';
import { hasStarted } from '../../shared/format.js';

export default function useBookingReview(initialEvent, { book, refreshEvent, onBooked }) {
  const [event, setEvent] = useState(initialEvent);
  const [tickets, setTickets] = useState(1);
  const [step, setStep] = useState('review');
  const [phase, setPhase] = useState('');
  const [problem, setProblem] = useState(null);
  const inFlight = useRef(false);
  const unavailable = hasStarted(event.startsAt) || event.seats < 1 || problem?.kind === 'removed';
  const blocked = unavailable || problem?.kind === 'unknown' || problem?.kind === 'refresh';
  const pending = phase !== '';
  const readyToBook = !blocked && !pending && tickets <= event.seats;

  function canSubmit() {
    if (!readyToBook || inFlight.current) return false;
    if (!hasStarted(event.startsAt)) return true;
    setProblem({ kind: 'availability', message: 'This event has already started.' });
    return false;
  }

  function goToPayment() {
    if (!canSubmit()) return;
    setProblem(null);
    setStep('payment');
  }

  function goToReview() {
    if (!inFlight.current) setStep('review');
  }

  function changeTickets(delta) {
    if (blocked || inFlight.current) return;
    setTickets((current) => Math.max(1, Math.min(event.seats, current + delta)));
    setProblem(null);
  }

  async function loadAvailability() {
    setStep('review');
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
        let message = 'Availability changed. Review the updated details before continuing.';
        if (latest.seats < tickets) message = `Only ${available} available. Please update your quantity.`;
        else if (latest.price !== event.price) message = 'The ticket price changed. Review the new total before continuing.';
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
    if (step !== 'payment' || !canSubmit()) return;
    inFlight.current = true;
    setPhase('booking');
    setProblem(null);
    try {
      onBooked(await book(event.id, tickets, event.price));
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

  return {
    event, tickets, step, pending, phase, problem, blocked, unavailable, readyToBook,
    changeTickets, goToPayment, goToReview, confirm, refreshAvailability,
  };
}
