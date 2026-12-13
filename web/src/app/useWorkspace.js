import { useCallback, useState } from 'react';
import { EMPTY_FILTERS, eventPayload, eventQuery } from '../features/events/eventFields.js';
import useAction from '../hooks/useAction.js';
import useResource from '../hooks/useResource.js';
import { bookingApi, eventApi } from '../services/api.js';

export default function useWorkspace(token, page, onUnauthorized) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const query = eventQuery(filters);
  const loadEvents = useCallback((signal) => eventApi.list(token, query, signal), [token, query]);
  const loadAdminEvents = useCallback((signal) => eventApi.list(token, '', signal), [token]);
  const loadBookings = useCallback((signal) => bookingApi.list(token, signal), [token]);

  const events = useResource(loadEvents, { enabled: page === 'events', onError: onUnauthorized });
  const adminEvents = useResource(loadAdminEvents, { enabled: page === 'manage', onError: onUnauthorized });
  const bookings = useResource(loadBookings, { enabled: page === 'bookings', onError: onUnauthorized });
  const { busy, feedback, run, clearFeedback } = useAction(onUnauthorized);

  function refreshEvents() {
    events.reload();
    adminEvents.reload();
  }

  async function book(eventId, tickets, expectedPrice) {
    try {
      const booking = await bookingApi.book(token, eventId, tickets, expectedPrice);
      refreshEvents();
      bookings.reload();
      return booking;
    } catch (error) {
      onUnauthorized(error);
      if (error.status === 404) refreshEvents();
      throw error;
    }
  }

  async function refreshBookingEvent(eventId) {
    try {
      return await eventApi.get(token, eventId);
    } catch (error) {
      onUnauthorized(error);
      throw error;
    } finally {
      refreshEvents();
    }
  }

  function cancelBooking(bookingId) {
    return run(async () => {
      await bookingApi.cancel(token, bookingId);
      refreshEvents();
      bookings.reload();
    }, 'Booking cancelled and seats returned.');
  }

  function saveEvent(eventId, draft, handleError) {
    return run(async () => {
      await eventApi.save(token, eventId, await eventPayload(draft));
      refreshEvents();
    }, eventId ? 'Event details updated.' : 'Event published.', handleError);
  }

  function deleteEvent(eventId) {
    return run(async () => {
      await eventApi.remove(token, eventId);
      refreshEvents();
    }, 'Event deleted.');
  }

  function addSeats(eventId, seats) {
    return run(async () => {
      await eventApi.addSeats(token, eventId, seats);
      refreshEvents();
    }, 'Seats added.');
  }

  return {
    events, adminEvents, bookings, filters, busy, feedback, clearFeedback,
    changeFilter: (key, value) => setFilters((current) => ({ ...current, [key]: value })),
    resetFilters: () => setFilters(EMPTY_FILTERS),
    book, refreshBookingEvent, cancelBooking, saveEvent, deleteEvent, addSeats,
  };
}
