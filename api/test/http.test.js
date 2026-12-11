import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store.js';

test('HTTP flow registers accounts, enforces roles, and books an event', async (t) => {
  const store = createStore(':memory:');
  const app = createApp(store, { adminEmails: 'host@example.com', jwtSecret: 'test-secret' });
  const server = app.listen(0);
  t.after(() => { server.close(); store.close(); });
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const post = (path, body, token) => fetch(`${base}${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body),
  });
  const adminResponse = await post('/auth/register', { name: 'Host', email: 'host@example.com', password: 'secure-pass' });
  assert.equal(adminResponse.status, 201);
  const admin = (await adminResponse.json()).data;
  assert.equal(admin.user.role, 'admin');

  const userResponse = await post('/auth/register', { name: 'Guest', email: 'guest@example.com', password: 'secure-pass', role: 'admin' });
  assert.equal(userResponse.status, 201);
  const user = (await userResponse.json()).data;
  assert.equal(user.user.role, 'user');

  const forbidden = await post('/events', { name: 'Nope' }, user.token);
  assert.equal(forbidden.status, 403);
  const eventResponse = await post('/events', { code: 'HTTP-1', name: 'Live Room', venue: 'Main Hall', category: 'concert', startsAt: new Date(Date.now() + 86_400_000).toISOString(), price: 18, seats: 5 }, admin.token);
  assert.equal(eventResponse.status, 201);
  const event = (await eventResponse.json()).data;

  const bookingResponse = await post(`/events/${event.id}/book`, { tickets: 2 }, user.token);
  assert.equal(bookingResponse.status, 201);
  assert.equal((await bookingResponse.json()).data.totalPrice, 36);
  const bookingsResponse = await fetch(`${base}/bookings/me`, { headers: { Authorization: `Bearer ${user.token}` } });
  assert.equal(bookingsResponse.status, 200);
  assert.equal((await bookingsResponse.json()).data.length, 1);
});
