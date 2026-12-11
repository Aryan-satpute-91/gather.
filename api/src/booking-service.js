import { randomUUID, pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';

export class DomainError extends Error {
  constructor(message, status = 400) { super(message); this.name = 'DomainError'; this.status = status; }
}

const isoNow = () => new Date().toISOString();
const cleanUser = (row) => row && ({ id: row.id, name: row.name, email: row.email, role: row.role, createdAt: row.created_at });
const asEvent = (row) => row && ({ id: row.id, code: row.code, name: row.name, venue: row.venue, category: row.category, startsAt: row.starts_at, price: row.price, seats: row.seats, createdAt: row.created_at });
const asBooking = (row) => row && ({ id: row.id, userId: row.user_id, eventId: row.event_id, eventName: row.event_name, venue: row.venue, startsAt: row.starts_at, tickets: row.tickets, totalPrice: row.total_price, bookedAt: row.booked_at, status: row.status });

function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = pbkdf2Sync(password, salt, 120_000, 32, 'sha256').toString('hex');
  return `${salt}:${derived}`;
}
function verifyPassword(password, stored) {
  const [salt, expectedHex] = stored.split(':');
  const actual = pbkdf2Sync(password, salt, 120_000, 32, 'sha256');
  return timingSafeEqual(actual, Buffer.from(expectedHex, 'hex'));
}

export class BookingService {
  constructor(store) { this.db = store.db; }

  register({ name, email, password, role = 'user' }) {
    if (typeof name !== 'string' || name.trim().length < 2) throw new DomainError('Name must be at least 2 characters.');
    if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email.trim())) throw new DomainError('Enter a valid email address.');
    if (typeof password !== 'string' || password.length < 8) throw new DomainError('Password must be at least 8 characters.');
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const user = { id: randomUUID(), name: name.trim(), email: normalizedEmail, password_hash: passwordHash(password), role: role === 'admin' ? 'admin' : 'user', created_at: isoNow() };
      this.db.prepare('INSERT INTO users (id,name,email,password_hash,role,created_at) VALUES (@id,@name,@email,@password_hash,@role,@created_at)').run(user);
      return cleanUser(user);
    } catch (error) {
      if (error.code === 'ERR_SQLITE_CONSTRAINT_UNIQUE' || /UNIQUE constraint failed/.test(error.message)) throw new DomainError('An account with this email already exists.', 409);
      throw error;
    }
  }

  login(email, password) {
    const user = this.db.prepare('SELECT * FROM users WHERE email = ?').get(String(email ?? '').trim().toLowerCase());
    if (!user || typeof password !== 'string' || !verifyPassword(password, user.password_hash)) throw new DomainError('Email or password is incorrect.', 401);
    return cleanUser(user);
  }

  createEvent(actorId, input) {
    this.#requireAdmin(actorId);
    const event = this.#validateEvent(input, true);
    const row = { id: randomUUID(), ...event, created_at: isoNow() };
    try {
      this.db.prepare('INSERT INTO events (id,code,name,venue,category,starts_at,price,seats,created_at) VALUES (@id,@code,@name,@venue,@category,@starts_at,@price,@seats,@created_at)').run(row);
    } catch (error) {
      if (error.code === 'ERR_SQLITE_CONSTRAINT_UNIQUE' || /UNIQUE constraint failed/.test(error.message)) throw new DomainError('Event code must be unique.', 409);
      throw error;
    }
    return asEvent(row);
  }

  updateEvent(actorId, id, updates) {
    this.#requireAdmin(actorId);
    const existing = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    if (!existing) throw new DomainError('Event not found.', 404);
    const event = this.#validateEvent({ ...asEvent(existing), ...updates }, false);
    const confirmedTickets = this.db.prepare("SELECT COALESCE(SUM(tickets), 0) AS total FROM bookings WHERE event_id=? AND status='confirmed'").get(id).total;
    if (event.seats < confirmedTickets) throw new DomainError(`Available seats cannot be lower than ${confirmedTickets}, the number already booked.`, 409);
    try {
      this.db.prepare('UPDATE events SET code=?,name=?,venue=?,category=?,starts_at=?,price=?,seats=? WHERE id=?').run(event.code, event.name, event.venue, event.category, event.starts_at, event.price, event.seats, id);
    } catch (error) {
      if (error.code === 'ERR_SQLITE_CONSTRAINT_UNIQUE' || /UNIQUE constraint failed/.test(error.message)) throw new DomainError('Event code must be unique.', 409);
      throw error;
    }
    return this.getEvent(id);
  }

  deleteEvent(actorId, id) {
    this.#requireAdmin(actorId);
    if (!this.getEvent(id)) throw new DomainError('Event not found.', 404);
    const history = this.db.prepare('SELECT COUNT(*) AS count FROM bookings WHERE event_id=?').get(id).count;
    if (history) throw new DomainError('Events with booking history cannot be deleted.', 409);
    const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    if (!result.changes) throw new DomainError('Event not found.', 404);
  }

  addSeats(actorId, id, seats) {
    this.#requireAdmin(actorId);
    if (!Number.isSafeInteger(seats) || seats < 1) throw new DomainError('Seats must be a whole number of at least 1.');
    const result = this.db.prepare('UPDATE events SET seats = seats + ? WHERE id = ?').run(seats, id);
    if (!result.changes) throw new DomainError('Event not found.', 404);
    return this.getEvent(id);
  }

  getEvent(id) { return asEvent(this.db.prepare('SELECT * FROM events WHERE id = ?').get(id)); }
  listEvents() {
    return this.db.prepare('SELECT * FROM events WHERE starts_at > ? ORDER BY starts_at ASC').all(isoNow()).map(asEvent);
  }

  searchEvents({ q, name, venue, category, from, to, minPrice, maxPrice } = {}) {
    const clauses = ['starts_at > ?'];
    const values = [isoNow()];
    const addLike = (column, value) => { if (value) { clauses.push(`${column} LIKE ? COLLATE NOCASE`); values.push(`%${String(value).trim()}%`); } };
    addLike('name', name); addLike('venue', venue);
    if (q) { clauses.push('(name LIKE ? COLLATE NOCASE OR venue LIKE ? COLLATE NOCASE OR category LIKE ? COLLATE NOCASE)'); values.push(...Array(3).fill(`%${String(q).trim()}%`)); }
    if (category) { clauses.push('category = ? COLLATE NOCASE'); values.push(String(category)); }
    if (from && Number.isFinite(Date.parse(from))) { clauses.push('starts_at >= ?'); values.push(new Date(from).toISOString()); }
    if (to && Number.isFinite(Date.parse(to))) { clauses.push('starts_at <= ?'); values.push(new Date(to).toISOString()); }
    if (minPrice !== undefined && minPrice !== '') {
      const value = Number(minPrice); if (!Number.isFinite(value) || value < 0) throw new DomainError('Minimum price must be zero or more.');
      clauses.push('price >= ?'); values.push(value);
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      const value = Number(maxPrice); if (!Number.isFinite(value) || value < 0) throw new DomainError('Maximum price must be zero or more.');
      clauses.push('price <= ?'); values.push(value);
    }
    return this.db.prepare(`SELECT * FROM events WHERE ${clauses.join(' AND ')} ORDER BY starts_at ASC`).all(...values).map(asEvent);
  }

  book(userId, eventId, tickets) {
    if (!Number.isSafeInteger(tickets) || tickets < 1) throw new DomainError('Tickets must be a whole number of at least 1.');
    const event = this.db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    if (!event) throw new DomainError('Event not found.', 404);
    if (new Date(event.starts_at) <= new Date()) throw new DomainError('This event has already started or passed.', 409);
    if (tickets > event.seats) throw new DomainError(`Only ${event.seats} seats remain.`, 409);
    const booking = { id: randomUUID(), user_id: userId, event_id: eventId, tickets, total_price: event.price * tickets, booked_at: isoNow(), status: 'confirmed' };
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const changed = this.db.prepare('UPDATE events SET seats = seats - ? WHERE id = ? AND seats >= ?').run(tickets, eventId, tickets);
      if (!changed.changes) throw new DomainError('There are not enough seats remaining.', 409);
      this.db.prepare('INSERT INTO bookings (id,user_id,event_id,tickets,total_price,booked_at,status) VALUES (@id,@user_id,@event_id,@tickets,@total_price,@booked_at,@status)').run(booking);
      this.db.exec('COMMIT');
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
    return asBooking({ ...booking, event_name: event.name, venue: event.venue, starts_at: event.starts_at });
  }

  listBookings(userId) {
    return this.db.prepare(`SELECT b.*, e.name AS event_name, e.venue, e.starts_at FROM bookings b JOIN events e ON e.id=b.event_id WHERE b.user_id=? ORDER BY b.booked_at DESC`).all(userId).map(asBooking);
  }

  cancel(userId, bookingId) {
    const booking = this.db.prepare('SELECT b.*, e.starts_at FROM bookings b JOIN events e ON e.id=b.event_id WHERE b.id=?').get(bookingId);
    if (!booking) throw new DomainError('Booking not found.', 404);
    if (booking.user_id !== userId) throw new DomainError('Only the person who made this booking can cancel it.', 403);
    if (booking.status === 'cancelled') throw new DomainError('This booking has already been cancelled.', 409);
    if (new Date(booking.starts_at) <= new Date()) throw new DomainError('Bookings can only be cancelled before the event starts.', 409);
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare("UPDATE bookings SET status='cancelled' WHERE id=? AND status='confirmed'").run(bookingId);
      this.db.prepare('UPDATE events SET seats=seats+? WHERE id=?').run(booking.tickets, booking.event_id);
      this.db.exec('COMMIT');
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
    return { ...asBooking({ ...booking, event_name: booking.event_name, venue: booking.venue }), status: 'cancelled' };
  }

  #requireAdmin(id) {
    const user = this.db.prepare('SELECT role FROM users WHERE id=?').get(id);
    if (!user || user.role !== 'admin') throw new DomainError('Administrator access is required.', 403);
  }

  #validateEvent(input, requireAll) {
    const requiredText = (key, label) => {
      const value = input[key];
      if (typeof value !== 'string' || !value.trim()) throw new DomainError(`${label} is required.`);
      return value.trim();
    };
    const price = Number(input.price);
    const seats = Number(input.seats);
    const date = Date.parse(input.startsAt);
    if (!Number.isFinite(date)) throw new DomainError('A valid event date and time is required.');
    if (!Number.isFinite(price) || price < 0) throw new DomainError('Ticket price must be zero or more.');
    if (!Number.isSafeInteger(seats) || seats < 0 || (!requireAll && seats < 0)) throw new DomainError('Seats must be a whole number of zero or more.');
    return { code: requiredText('code', 'Event code'), name: requiredText('name', 'Event name'), venue: requiredText('venue', 'Venue'), category: requiredText('category', 'Category'), starts_at: new Date(date).toISOString(), price, seats };
  }
}
