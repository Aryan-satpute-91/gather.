import express from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { BookingService, DomainError } from './booking-service.js';

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
export function signToken(user, secret = process.env.JWT_SECRET || 'local-development-secret-change-me') {
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({ sub: user.id, role: user.role, name: user.name, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12 });
  const signature = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}
function verifyToken(token, secret = process.env.JWT_SECRET || 'local-development-secret-change-me') {
  const [header, payload, signature] = String(token).split('.');
  if (!header || !payload || !signature) throw new DomainError('Invalid or expired session. Please sign in again.', 401);
  const expected = createHmac('sha256', secret).update(`${header}.${payload}`).digest();
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new DomainError('Invalid or expired session. Please sign in again.', 401);
  let claims;
  try { claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); } catch { throw new DomainError('Invalid or expired session. Please sign in again.', 401); }
  if (!claims.sub || claims.exp <= Date.now() / 1000) throw new DomainError('Invalid or expired session. Please sign in again.', 401);
  return claims;
}

export function createApp(store, options = {}) {
  const app = express();
  const service = new BookingService(store);
  const adminEmails = new Set((options.adminEmails ?? process.env.ADMIN_EMAILS ?? '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean));
  app.use(express.json({ limit: '100kb' }));
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', options.webOrigin || process.env.WEB_ORIGIN || 'http://localhost:5173');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  const auth = (req, _res, next) => {
    try {
      const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
      if (!token) throw new DomainError('Sign in to continue.', 401);
      req.user = verifyToken(token, options.jwtSecret);
      next();
    } catch (error) { next(error); }
  };
  const ok = (res, data, status = 200) => res.status(status).json({ data });

  app.get('/api/health', (_req, res) => ok(res, { status: 'ok' }));
  app.post('/api/auth/register', (req, res, next) => {
    try {
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const role = adminEmails.has(email) ? 'admin' : 'user';
      const user = service.register({ ...req.body, role });
      ok(res, { user, token: signToken(user, options.jwtSecret) }, 201);
    } catch (error) { next(error); }
  });
  app.post('/api/auth/login', (req, res, next) => {
    try { const user = service.login(req.body?.email, req.body?.password); ok(res, { user, token: signToken(user, options.jwtSecret) }); }
    catch (error) { next(error); }
  });

  app.get('/api/events/search', auth, (req, res, next) => {
    try { ok(res, service.searchEvents(req.query)); } catch (error) { next(error); }
  });
  app.get('/api/events', auth, (_req, res, next) => {
    try { ok(res, service.listEvents()); } catch (error) { next(error); }
  });
  app.post('/api/events', auth, (req, res, next) => {
    try { ok(res, service.createEvent(req.user.sub, req.body), 201); } catch (error) { next(error); }
  });
  app.put('/api/events/:id', auth, (req, res, next) => {
    try { ok(res, service.updateEvent(req.user.sub, req.params.id, req.body)); } catch (error) { next(error); }
  });
  app.delete('/api/events/:id', auth, (req, res, next) => {
    try { service.deleteEvent(req.user.sub, req.params.id); res.sendStatus(204); } catch (error) { next(error); }
  });
  app.post('/api/events/:id/book', auth, (req, res, next) => {
    try { ok(res, service.book(req.user.sub, req.params.id, req.body?.tickets), 201); } catch (error) { next(error); }
  });
  app.post('/api/events/:id/add-seats', auth, (req, res, next) => {
    try { ok(res, service.addSeats(req.user.sub, req.params.id, req.body?.seats)); } catch (error) { next(error); }
  });
  app.get('/api/bookings/me', auth, (_req, res, next) => {
    try { ok(res, service.listBookings(_req.user.sub)); } catch (error) { next(error); }
  });
  app.post('/api/bookings/:id/cancel', auth, (req, res, next) => {
    try { ok(res, service.cancel(req.user.sub, req.params.id)); } catch (error) { next(error); }
  });
  app.use((_req, _res, next) => next(new DomainError('Route not found.', 404)));
  app.use((error, _req, res, _next) => {
    if (res.headersSent) return;
    const status = error instanceof DomainError ? error.status : 500;
    if (status === 500) console.error(error);
    res.status(status).json({ error: status === 500 ? 'Something went wrong.' : error.message });
  });
  return app;
}
