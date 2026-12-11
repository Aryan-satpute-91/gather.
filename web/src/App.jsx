import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const initialSession = () => {
  try { return JSON.parse(localStorage.getItem('gather-session') || 'null'); } catch { return null; }
};
const blankEvent = { code: '', name: '', venue: '', category: 'concert', startsAt: '', price: '', seats: '' };
const formatDate = (date) => new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(date));
const money = (value) => new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(value);
const past = (date) => new Date(date) <= new Date();

async function request(path, { token, ...options } = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options?.headers },
  });
  if (response.status === 204) return null;
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Something went wrong.');
  return body.data;
}

function Icon({ name, size = 18 }) {
  const shared = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  const paths = {
    ticket: <><path d="M3 8a2 2 0 0 0 0 4v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4a2 2 0 0 1 0-4V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z"/><path d="M13 5v2m0 4v2m0 4v2"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1L19 14Z"/></>,
  };
  return <svg {...shared}>{paths[name]}</svg>;
}

function ThemeToggle({ theme, onToggle }) {
  return <button className="theme-toggle" onClick={onToggle} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}><span className="theme-icon">{theme === 'light' ? '☾' : '☼'}</span><span>{theme === 'light' ? 'Dark' : 'Light'}</span></button>;
}

function AuthScreen({ onSession, theme, onToggleTheme }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (key) => (event) => setForm((value) => ({ ...value, [key]: event.target.value }));
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const session = await request(`/auth/${mode === 'login' ? 'login' : 'register'}`, { method: 'POST', body: JSON.stringify(form) });
      onSession(session);
    } catch (issue) { setError(issue.message); } finally { setBusy(false); }
  }
  return <main className={`auth-wrap theme-${theme}`}><div className="auth-theme-toggle"><ThemeToggle theme={theme} onToggle={onToggleTheme}/></div>
    <section className="auth-story">
      <a className="brand brand-light" href="#home"><span className="brand-mark"><Icon name="ticket" size={19}/></span> gather<span className="brand-period">.</span></a>
      <div className="story-copy"><span className="eyebrow eyebrow-light"><Icon name="spark" size={14}/> YOUR NEXT GOOD STORY</span><h1>Make room<br/>for <em>something</em><br/>memorable.</h1><p>Thoughtful gatherings, loud rooms, and the people you came to meet.</p></div>
      <div className="story-foot"><span>GOOD THINGS HAPPEN TOGETHER</span><span>01 — 04</span></div>
      <div className="story-orbit orbit-one"/><div className="story-orbit orbit-two"/><div className="story-orbit orbit-three"/>
    </section>
    <section className="auth-panel"><div className="auth-mobile-brand"><a className="brand" href="#home"><span className="brand-mark"><Icon name="ticket" size={19}/></span> gather<span className="brand-period">.</span></a></div>
      <div className="auth-card"><span className="eyebrow">A PLACE FOR YOUR PLANS</span><h2>{mode === 'login' ? 'Welcome back.' : 'Find your people.'}</h2><p className="auth-subtitle">{mode === 'login' ? 'Sign in to pick up where you left off.' : 'Create an account to find your next favorite thing.'}</p>
        <form onSubmit={submit} className="auth-form">
          {mode === 'register' && <label>Your name<input autoComplete="name" value={form.name} onChange={change('name')} placeholder="Alex Morgan" required minLength="2"/></label>}
          <label>Email address<input type="email" autoComplete="email" value={form.email} onChange={change('email')} placeholder="you@example.com" required/></label>
          <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={change('password')} placeholder="At least 8 characters" minLength="8" required/></label>
          {error && <div className="alert" role="alert">{error}</div>}
          <button className="button button-dark button-wide" disabled={busy}>{busy ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create account'}<Icon name="arrow" size={17}/></button>
        </form>
        <p className="switch-mode">{mode === 'login' ? 'New around here?' : 'Already have an account?'} <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></p>
        <div className="auth-note"><span className="tiny-dot"/> Your plans are personal and always yours.</div>
      </div>
    </section>
  </main>;
}

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('gather-theme') || 'light');
  const [session, setSession] = useState(initialSession);
  const [tab, setTab] = useState('events');
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [filters, setFilters] = useState({ q: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' });
  const [ticketCounts, setTicketCounts] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(blankEvent);
  const [editing, setEditing] = useState(null);
  const [seatAdds, setSeatAdds] = useState({});
  const admin = session?.user?.role === 'admin';
  const query = useMemo(() => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== ''));
    return params.toString();
  }, [filters]);

  const loadEvents = useCallback(async () => {
    if (!session?.token) return;
    try { setEvents(await request(`/events${query ? `/search?${query}` : ''}`, { token: session.token })); }
    catch (issue) { setError(issue.message); }
  }, [session?.token, query]);
  const loadBookings = useCallback(async () => {
    if (!session?.token) return;
    try { setBookings(await request('/bookings/me', { token: session.token })); }
    catch (issue) { setError(issue.message); }
  }, [session?.token]);

  useEffect(() => { if (session?.token) { setError(''); loadEvents(); } }, [session?.token, loadEvents]);
  useEffect(() => { if (session?.token && tab === 'bookings') loadBookings(); }, [session?.token, tab, loadBookings]);
  useEffect(() => { if (session) localStorage.setItem('gather-session', JSON.stringify(session)); else localStorage.removeItem('gather-session'); }, [session]);
  useEffect(() => { localStorage.setItem('gather-theme', theme); document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 3500); return () => clearTimeout(timer); }, [notice]);

  async function run(action, success) {
    setError(''); setNotice(''); setBusy(true);
    try { await action(); if (success) setNotice(success); }
    catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }
  async function book(event) {
    const tickets = Number(ticketCounts[event.id] || 1);
    await run(async () => { await request(`/events/${event.id}/book`, { token: session.token, method: 'POST', body: JSON.stringify({ tickets }) }); await loadEvents(); }, 'You’re all set. Your booking is confirmed.');
  }
  async function cancel(booking) {
    await run(async () => { await request(`/bookings/${booking.id}/cancel`, { token: session.token, method: 'POST' }); await loadBookings(); await loadEvents(); }, 'Booking cancelled and seats returned.');
  }
  function signOut() { setSession(null); setEvents([]); setBookings([]); setTab('events'); }
  function editEvent(event) {
    setEditing(event.id);
    setDraft({ code: event.code, name: event.name, venue: event.venue, category: event.category, startsAt: new Date(event.startsAt).toISOString().slice(0, 16), price: event.price, seats: event.seats });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function saveEvent(event) {
    event.preventDefault();
    await run(async () => {
      const payload = { ...draft, price: Number(draft.price), seats: Number(draft.seats), startsAt: new Date(draft.startsAt).toISOString() };
      await request(editing ? `/events/${editing}` : '/events', { token: session.token, method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      setDraft(blankEvent); setEditing(null); await loadEvents();
    }, editing ? 'Event details updated.' : 'Your event is live.');
  }
  async function removeEvent(event) {
    if (!window.confirm(`Delete “${event.name}”? Existing bookings prevent deletion.`)) return;
    await run(async () => { await request(`/events/${event.id}`, { token: session.token, method: 'DELETE' }); await loadEvents(); }, 'Event deleted.');
  }
  async function addSeats(event) {
    const seats = Number(seatAdds[event.id]);
    await run(async () => { await request(`/events/${event.id}/add-seats`, { token: session.token, method: 'POST', body: JSON.stringify({ seats }) }); setSeatAdds((value) => ({ ...value, [event.id]: '' })); await loadEvents(); }, 'Seats added.');
  }

  if (!session) return <AuthScreen onSession={setSession} theme={theme} onToggleTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}/>;
  const visibleEvents = events;
  return <div className={`app-shell theme-${theme}`} id="home">
    <header className="topbar"><a className="brand" href="#home"><span className="brand-mark"><Icon name="ticket" size={19}/></span> gather<span className="brand-period">.</span></a>
      <nav className="main-nav" aria-label="Main navigation"><button className={tab === 'events' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('events')}>Discover</button><button className={tab === 'bookings' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('bookings')}>My bookings</button>{admin && <button className={tab === 'manage' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('manage')}>Manage events</button>}</nav>
      <div className="user-tools"><ThemeToggle theme={theme} onToggle={() => setTheme(theme === 'light' ? 'dark' : 'light')}/><span className="user-greeting">Hi, {session.user.name.split(' ')[0]}</span><span className="avatar">{session.user.name.slice(0, 1).toUpperCase()}</span><button className="icon-button" onClick={signOut} aria-label="Sign out" title="Sign out"><Icon name="logout"/></button></div>
    </header>
    <main>
      <section className="hero-banner"><div className="hero-copy"><span className="eyebrow eyebrow-light"><span className="live-dot"/> FIND YOUR NEXT FAVORITE THING</span><h1>Make a little<br/><em>room for wonder.</em></h1><p>Good plans start here. Discover experiences worth showing up for.</p></div><div className="hero-art" aria-hidden="true"><div className="hero-disc disc-a"/><div className="hero-disc disc-b"/><div className="hero-ticket"><span>ADMIT ONE</span><strong>YOUR<br/>NEXT<br/>STORY</strong><small>✳ GOOD THINGS HAPPEN HERE</small></div><div className="hero-star star-a">✳</div><div className="hero-star star-b">✳</div><div className="hero-stamp">GATHER<br/>WELL</div></div><div className="hero-index">CURATED FOR THE CURIOUS <span>✳</span> 2026</div></section>
      {tab === 'events' && <>
        <section className="discover-head"><div><span className="eyebrow">THE GOOD STUFF</span><h2>Find your next thing.</h2><p>Small rooms, big nights, new perspectives.</p></div><div className="event-count"><strong>{events.length.toString().padStart(2, '0')}</strong><span>UPCOMING<br/>GATHERINGS</span></div></section>
        <section className="filter-panel"><div className="search-box"><Icon name="search"/><input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder="Search events, places, ideas" aria-label="Search events"/></div><select aria-label="Category" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}><option value="">All categories</option><option>concert</option><option>conference</option><option>sports</option><option>theatre</option><option>workshop</option></select><input aria-label="From date" type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })}/><input aria-label="To date" type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })}/><div className="price-filters"><input aria-label="Minimum price" type="number" min="0" placeholder="$ Min" value={filters.minPrice} onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}/><span>—</span><input aria-label="Maximum price" type="number" min="0" placeholder="$ Max" value={filters.maxPrice} onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}/></div></section>
        {visibleEvents.length > 0 && <>
          <EventCarousel events={visibleEvents} theme={theme}/>
          <section className="manual-events" aria-label="All upcoming events"><div className="manual-events-heading"><div><span className="eyebrow">PICK YOUR NEXT PLAN</span><h2>All upcoming events.</h2><p>Browse the full lineup and book your spot.</p></div><span className="manual-event-total">{visibleEvents.length.toString().padStart(2, '0')} EVENTS</span></div><div className="event-grid">{visibleEvents.map((event, index) => <EventCard key={event.id} event={event} index={index} count={ticketCounts[event.id] || 1} setCount={(count) => setTicketCounts((all) => ({ ...all, [event.id]: count }))} onBook={() => book(event)} admin={admin} onEdit={() => editEvent(event)} onDelete={() => removeEvent(event)} seatValue={seatAdds[event.id] || ''} setSeatValue={(value) => setSeatAdds((all) => ({ ...all, [event.id]: value }))} onAddSeats={() => addSeats(event)}/>)}</div></section>
        </>}
        {!visibleEvents.length && <div className="empty-state"><span className="empty-icon"><Icon name="spark" size={24}/></span><h3>No plans found. Yet.</h3><p>Try a different search or check back soon for something good.</p></div>}
      </>}
      {tab === 'bookings' && <section className="page-section"><div className="section-title"><span className="eyebrow">YOUR PLANS</span><h2>My bookings.</h2><p>Everything you’re looking forward to, all in one place.</p></div><div className="booking-list">{bookings.map((booking) => <BookingRow key={booking.id} booking={booking} onCancel={() => cancel(booking)} busy={busy}/>)}</div>{!bookings.length && <div className="empty-state"><span className="empty-icon"><Icon name="ticket" size={24}/></span><h3>Your calendar has room.</h3><p>Find an event that feels like you and make a plan.</p><button className="button button-dark" onClick={() => setTab('events')}>Explore events <Icon name="arrow" size={16}/></button></div>}</section>}
      {tab === 'manage' && admin && <section className="page-section"><div className="section-title"><span className="eyebrow">FOR THE HOSTS</span><h2>Make it happen.</h2><p>Give people something to put on their calendar.</p></div><form className="admin-form" onSubmit={saveEvent}><div className="admin-form-head"><div><span className="eyebrow">{editing ? 'UPDATE DETAILS' : 'NEW GATHERING'}</span><h3>{editing ? 'Edit event' : 'Create an event'}</h3></div>{editing && <button type="button" className="text-button" onClick={() => { setEditing(null); setDraft(blankEvent); }}>Cancel edit</button>}</div><div className="form-grid"><label>Event name<input required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="A night to remember"/></label><label>Event code<input required value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })} placeholder="GTHR-001"/></label><label>Venue<input required value={draft.venue} onChange={(e) => setDraft({ ...draft, venue: e.target.value })} placeholder="The Garden Room"/></label><label>Category<select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}><option>concert</option><option>conference</option><option>sports</option><option>theatre</option><option>workshop</option></select></label><label>Date &amp; time<input required type="datetime-local" value={draft.startsAt} onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })}/></label><label>Ticket price<input required type="number" min="0" step="0.01" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} placeholder="25.00"/></label><label>Available seats<input required type="number" min="0" step="1" value={draft.seats} onChange={(e) => setDraft({ ...draft, seats: e.target.value })} placeholder="80"/></label></div><button className="button button-dark" disabled={busy}>{editing ? 'Save changes' : 'Publish event'}<Icon name="arrow" size={16}/></button></form><div className="manage-list"><h3>Live events <span>{events.length}</span></h3>{events.map((event) => <div className="manage-row" key={event.id}><div><strong>{event.name}</strong><span>{formatDate(event.startsAt)} · {event.seats} seats</span></div><div className="manage-actions"><input type="number" min="1" placeholder="+ seats" aria-label={`Add seats to ${event.name}`} value={seatAdds[event.id] || ''} onChange={(e) => setSeatAdds({ ...seatAdds, [event.id]: e.target.value })}/><button className="text-button" onClick={() => addSeats(event)}>Add</button><button className="text-button" onClick={() => editEvent(event)}>Edit</button><button className="text-button danger-text" onClick={() => removeEvent(event)}>Delete</button></div></div>)}</div></section>}
      {error && <div className="toast toast-error" role="alert"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss">×</button></div>}
      {notice && <div className="toast toast-success" role="status"><span>✓</span> {notice}</div>}
    </main>
    <footer className="footer"><a className="brand" href="#home"><span className="brand-mark"><Icon name="ticket" size={16}/></span> gather<span className="brand-period">.</span></a><span>Make time for the things that make you feel alive.</span><span>© GATHER 2026</span></footer>
  </div>;
}

function EventCarousel({ events, theme }) {
  const [hovered, setHovered] = useState(null);
  const rotationRef = useRef(0);
  const ringRef = useRef(null);
  const velocity = useRef(0);
  const drag = useRef(null);
  const reelEvents = events.slice(0, 8);
  const step = 360 / reelEvents.length;
  const radius = Math.min(420, Math.max(260, reelEvents.length * 39));

  useEffect(() => {
    let frame;
    const animate = () => {
      let next = rotationRef.current;
      if (drag.current) {
        next += velocity.current;
      } else if (hovered !== null) {
        const base = -hovered * step;
        const target = base + 360 * Math.round((next - base) / 360);
        next += (target - next) * 0.075;
        velocity.current = 0;
      } else {
        next += velocity.current;
        velocity.current *= 0.94;
        if (Math.abs(velocity.current) < 0.008) velocity.current = 0;
        if (theme === 'light' && !velocity.current) next -= 0.035;
      }
      rotationRef.current = next;
      if (ringRef.current) {
        const stageWidth = ringRef.current.parentElement.clientWidth;
        const orbit = Math.min(radius, stageWidth * 0.42);
        Array.from(ringRef.current.children).forEach((slot, index) => {
          let degrees = ((index * step + next) % 360 + 360) % 360;
          if (degrees > 180) degrees -= 360;
          const angle = degrees * Math.PI / 180;
          const x = Math.sin(angle) * orbit;
          const y = Math.sin(angle * 2) * Math.min(34, orbit * 0.08);
          const z = Math.cos(angle) * radius * 0.48;
          const scale = 0.64 + 0.22 * (1 - Math.cos(angle)) / 2;
          slot.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateY(${-degrees}deg) scale(${scale})`;
        });
      }
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [hovered, step, theme, radius]);

  const startDrag = (event) => {
    if (event.button !== 0) return;
    if (event.target.closest('button, input, select, a, textarea')) return;
    drag.current = { last: event.clientX };
    velocity.current = 0;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event) => {
    if (!drag.current) return;
    const incremental = event.clientX - drag.current.last;
    drag.current.last = event.clientX;
    const next = rotationRef.current + incremental * 0.24;
    rotationRef.current = next;
    velocity.current = incremental * 0.19;
  };
  const endDrag = () => { drag.current = null; };
  const turn = (direction) => { velocity.current = direction * 3.2; setHovered(null); };

  return <section className={`carousel-wrap carousel-${theme}`} aria-label="Upcoming event carousel">
    <div className="carousel-heading"><span className="eyebrow">A LITTLE SOMETHING TO LOOK FORWARD TO</span><span className="drag-hint">DRAG TO EXPLORE <i/></span></div>
    <div className="carousel-stage" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onPointerLeave={() => { if (!drag.current) setHovered(null); }}>
      <div className="carousel-floor" aria-hidden="true"/>
      <div className="carousel-ring" ref={ringRef}>
        {reelEvents.map((event, index) => <div className={`carousel-slot ${hovered === index ? 'is-focused' : ''}`} key={event.id} onPointerEnter={() => { if (!drag.current) setHovered(index); }}>
          <ReelCard event={event} index={index}/>
          {theme === 'dark' && <div className="reflection" aria-hidden="true"><ReelCard event={event} index={index}/></div>}
        </div>)}
      </div>
      <button className="carousel-arrow carousel-prev" onClick={() => turn(1)} aria-label="Previous events">‹</button><button className="carousel-arrow carousel-next" onClick={() => turn(-1)} aria-label="Next events">›</button>
    </div>
    <div className="carousel-footer"><span>{reelEvents.length.toString().padStart(2, '0')} FEATURED EXPERIENCES</span><span>HOVER TO BRING ONE CLOSER</span></div>
  </section>;
}

function ReelCard({ event, index }) {
  const color = palette[index % palette.length];
  return <article className={`reel-card reel-${color}`}><div className="reel-art"><span className="reel-category">{event.category}</span><span className="reel-glyph" aria-hidden="true">{['✳', '◉', '✦', '〰', '✷'][index % 5]}</span><span className="reel-code">{event.code}</span></div><div className="reel-copy"><span className="reel-kicker">GATHERING NO. {(index + 1).toString().padStart(2, '0')}</span><h3>{event.name}</h3><span>{event.venue}</span></div></article>;
}

const palette = ['plum', 'amber', 'green', 'blue', 'rose'];
function EventCard({ event, index, count, setCount, onBook, admin, onEdit, onDelete, seatValue, setSeatValue, onAddSeats }) {
  const color = palette[index % palette.length];
  const category = event.category.toUpperCase();
  const unavailable = event.seats < 1 || past(event.startsAt);
  return <article className="event-card"><div className={`event-cover cover-${color}`}><div className="cover-top"><span className="category-pill">{category}</span><span className="cover-mark">G<span>.</span></span></div><div className="cover-glyph" aria-hidden="true">{['✳', '◉', '✦', '〰', '✷'][index % 5]}</div><div className="cover-caption"><span>GATHERING NO. {(index + 1).toString().padStart(2, '0')}</span><span>{event.code}</span></div></div><div className="event-content"><div className="event-date"><Icon name="calendar" size={15}/><span>{formatDate(event.startsAt)}</span></div><h3>{event.name}</h3><div className="event-venue"><Icon name="pin" size={15}/>{event.venue}</div><div className="event-bottom"><div><strong>{money(event.price)}</strong><span> per ticket</span></div><span className={event.seats < 5 ? 'seats low' : 'seats'}>{event.seats < 1 ? 'Sold out' : `${event.seats} left`}</span></div><div className="event-actions"><div className="quantity"><button aria-label="Remove one ticket" disabled={count <= 1} onClick={() => setCount(Math.max(1, count - 1))}>−</button><span>{count}</span><button aria-label="Add one ticket" disabled={count >= event.seats} onClick={() => setCount(Math.min(event.seats, count + 1))}>+</button></div><button className="button button-accent" disabled={unavailable || count > event.seats} onClick={onBook}>{past(event.startsAt) ? 'Started' : 'Book tickets'}<Icon name="arrow" size={15}/></button></div>{admin && <div className="card-admin"><input type="number" min="1" placeholder="Add seats" aria-label={`Add seats to ${event.name}`} value={seatValue} onChange={(e) => setSeatValue(e.target.value)}/><button onClick={onAddSeats}>Add</button><button onClick={onEdit}>Edit</button><button onClick={onDelete}>Delete</button></div>}</div></article>;
}

function BookingRow({ booking, onCancel, busy }) {
  const cancellable = booking.status === 'confirmed' && !past(booking.startsAt);
  return <article className="booking-row"><div className="booking-date"><span>{new Intl.DateTimeFormat(undefined, { month: 'short' }).format(new Date(booking.startsAt)).toUpperCase()}</span><strong>{new Intl.DateTimeFormat(undefined, { day: '2-digit' }).format(new Date(booking.startsAt))}</strong></div><div className="booking-main"><div className="booking-top"><div><span className="eyebrow">{booking.status === 'confirmed' ? 'YOU’RE GOING' : 'BOOKING CANCELLED'}</span><h3>{booking.eventName}</h3></div><span className={booking.status === 'confirmed' ? 'status status-confirmed' : 'status status-cancelled'}>{booking.status}</span></div><div className="booking-meta"><span><Icon name="calendar" size={14}/>{formatDate(booking.startsAt)}</span><span><Icon name="pin" size={14}/>{booking.venue}</span><span><Icon name="ticket" size={14}/>{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</span></div><div className="booking-bottom"><span>Total <strong>{money(booking.totalPrice)}</strong></span>{cancellable && <button className="text-button danger-text" onClick={onCancel} disabled={busy}>Cancel booking</button>}</div></div></article>;
}

export default App;
