import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/store.js';
import { BookingService, DomainError } from '../src/booking-service.js';

const future = (hours = 48) => new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
const setup = () => {
  const store = createStore(':memory:');
  const service = new BookingService(store);
  const admin = service.register({ name: 'Admin', email: 'admin@example.com', password: 'secure-pass', role: 'admin' });
  const user = service.register({ name: 'Alex', email: 'alex@example.com', password: 'secure-pass' });
  return { store, service, admin, user };
};
const eventInput = (overrides = {}) => ({
  code: 'EVT-001', name: 'Night of Jazz', venue: 'Blue Hall', category: 'concert',
  startsAt: future(), price: 25, seats: 4, ...overrides,
});

test('creates an event and rejects a duplicate event code', () => {
  const { store, service, admin } = setup();
  service.createEvent(admin.id, eventInput());
  assert.throws(() => service.createEvent(admin.id, eventInput({ name: 'Another show' })),
    (error) => error instanceof DomainError && error.status === 409 && /code/i.test(error.message));
  store.close();
});

test('normalizes email addresses, rejects duplicate users, and verifies passwords', () => {
  const { store, service } = setup();
  assert.equal(service.login(' ALEX@example.com ', 'secure-pass').email, 'alex@example.com');
  assert.throws(() => service.login('alex@example.com', 'wrong-pass'), (error) => error.status === 401);
  assert.throws(() => service.register({ name: 'Another Alex', email: 'ALEX@example.com', password: 'secure-pass' }), (error) => error.status === 409);
  store.close();
});

test('only admins can change event inventory and available seats cannot undercut confirmed bookings', () => {
  const { store, service, admin, user } = setup();
  const event = service.createEvent(admin.id, eventInput());
  service.book(user.id, event.id, 3);
  assert.throws(() => service.addSeats(user.id, event.id, 1), (error) => error.status === 403);
  assert.throws(() => service.updateEvent(admin.id, event.id, { seats: 0 }), /already booked/i);
  service.addSeats(admin.id, event.id, 2);
  assert.equal(service.getEvent(event.id).seats, 3);
  store.close();
});

test('booking snapshots ticket price and atomically reduces available seats', () => {
  const { store, service, admin, user } = setup();
  const event = service.createEvent(admin.id, eventInput());
  const booking = service.book(user.id, event.id, 2);
  service.updateEvent(admin.id, event.id, { price: 40 });
  assert.equal(booking.totalPrice, 50);
  assert.equal(service.getEvent(event.id).seats, 2);
  store.close();
});

test('rejects invalid ticket counts and leaves inventory untouched', () => {
  const { store, service, admin, user } = setup();
  const event = service.createEvent(admin.id, eventInput());
  for (const tickets of [0, -1, 1.5, '2', 5]) {
    assert.throws(() => service.book(user.id, event.id, tickets), DomainError);
  }
  assert.equal(service.getEvent(event.id).seats, 4);
  store.close();
});

test('prevents booking past events', () => {
  const { store, service, admin, user } = setup();
  const event = service.createEvent(admin.id, eventInput({ startsAt: new Date(Date.now() - 60_000).toISOString() }));
  assert.throws(() => service.book(user.id, event.id, 1), /started|past/i);
  store.close();
});

test('cancellation is owner-only, happens once, and restores inventory', () => {
  const { store, service, admin, user } = setup();
  const other = service.register({ name: 'Sam', email: 'sam@example.com', password: 'secure-pass' });
  const event = service.createEvent(admin.id, eventInput());
  const booking = service.book(user.id, event.id, 3);
  assert.throws(() => service.cancel(other.id, booking.id), (error) => error.status === 403);
  service.cancel(user.id, booking.id);
  assert.equal(service.getEvent(event.id).seats, 4);
  assert.throws(() => service.cancel(user.id, booking.id), /already/i);
  store.close();
});

test('event search filters by text, category, date range, and price range', () => {
  const { store, service, admin } = setup();
  service.createEvent(admin.id, eventInput({ code: 'JAZZ-1', category: 'concert', price: 25 }));
  service.createEvent(admin.id, eventInput({ code: 'CONF-1', name: 'Craft Conf', venue: 'North Center', category: 'conference', price: 100 }));
  assert.equal(service.searchEvents({ q: 'blue' }).length, 1);
  assert.equal(service.searchEvents({ category: 'conference', minPrice: 50 }).length, 1);
  assert.equal(service.searchEvents({ maxPrice: 30, from: future(-1), to: future(96) }).length, 1);
  store.close();
});
