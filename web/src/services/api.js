import { ApiError, request } from './client.js';

const eventPath = (id) => `/events/${encodeURIComponent(id)}`;
const bookingPath = (id) => `/bookings/${encodeURIComponent(id)}`;

async function requestList(path, options) {
  const data = await request(path, options);
  if (!Array.isArray(data)) throw new ApiError('The server returned an unexpected list.');
  return data;
}

export const authApi = {
  login: (body) => request('/auth/login', { method: 'POST', body }),
  register: (body) => request('/auth/register', { method: 'POST', body }),
};

export const eventApi = {
  list: (token, query, signal) => requestList(query ? `/events/search?${query}` : '/events', { token, signal }),
  async get(token, eventId) {
    const event = await request(eventPath(eventId), { token });
    if (event?.id !== eventId || typeof event.name !== 'string' || typeof event.venue !== 'string' ||
        !Number.isFinite(Date.parse(event.startsAt)) || !Number.isInteger(event.seats) || event.seats < 0 ||
        !Number.isFinite(event.price) || event.price < 0) {
      throw new ApiError('The server returned unexpected event details.');
    }
    return event;
  },
  save: (token, eventId, body) => request(eventId ? eventPath(eventId) : '/events', {
    token, method: eventId ? 'PUT' : 'POST', body,
  }),
  remove: (token, eventId) => request(eventPath(eventId), { token, method: 'DELETE' }),
  addSeats: (token, eventId, seats) => request(`${eventPath(eventId)}/add-seats`, {
    token, method: 'POST', body: { seats },
  }),
};

export const bookingApi = {
  list: (token, signal) => requestList('/bookings/me', { token, signal }),
  async book(token, eventId, tickets, expectedPrice) {
    const booking = await request(`${eventPath(eventId)}/book`, {
      token, method: 'POST', body: { tickets, expectedPrice },
    });
    if (booking?.status !== 'confirmed' || booking.eventId !== eventId ||
        typeof booking.id !== 'string' || typeof booking.eventName !== 'string' ||
        !Number.isInteger(booking.tickets) || booking.tickets < 1 || !Number.isFinite(booking.totalPrice)) {
      throw new ApiError('The server returned an unexpected booking.');
    }
    return booking;
  },
  cancel: (token, bookingId) => request(`${bookingPath(bookingId)}/cancel`, { token, method: 'POST' }),
};
