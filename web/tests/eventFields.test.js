import assert from 'node:assert/strict';
import test from 'node:test';
import { EMPTY_FILTERS, eventPayload, eventQuery } from '../src/features/events/eventFields.js';
import { returnPath } from '../src/app/routes.js';

test('event filters send independent event name and venue fields and omit cleared values', () => {
  const filters = {
    ...EMPTY_FILTERS, name: 'Jazz & Brass', venue: 'Blue Hall', category: 'concert', minPrice: '0', q: ' ',
  };
  assert.deepEqual(Object.fromEntries(new URLSearchParams(eventQuery(filters))), {
    name: 'Jazz & Brass', venue: 'Blue Hall', category: 'concert', minPrice: '0',
  });
  assert.equal(eventQuery(EMPTY_FILTERS), '');
});

test('event form validates inventory and preserves the numeric price in the API request', async () => {
  const draft = { name: 'Show', code: 'SHOW', venue: 'Main Hall', category: 'concert',
    startsAt: '2035-05-01T18:00:00.000Z', seats: '5', price: '200.25' };
  const payload = await eventPayload(draft);
  assert.equal(payload.seats, 5);
  assert.equal(payload.price, 200.25);
  assert.equal(payload.startsAt, draft.startsAt);
  await assert.rejects(eventPayload({ ...draft, seats: '1.5' }), /whole number/);
  await assert.rejects(eventPayload({ ...draft, price: '' }), /valid ticket price/);
});

test('sign-in return paths keep users inside the same application', () => {
  const signIn = (next) => new URL(`https://gather.example/sign-in?${new URLSearchParams({ next })}`);
  assert.equal(returnPath(signIn('/bookings#booking-example')), '/bookings#booking-example');
  assert.equal(returnPath(signIn('https://outside.example/')), '/');
  assert.equal(returnPath(signIn('/unrecognized')), '/');
});
