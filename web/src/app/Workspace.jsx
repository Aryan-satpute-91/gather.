import React, { useLayoutEffect, useRef, useState } from 'react';
import AppHeader from '../components/AppHeader.jsx';
import { FeedbackToast } from '../components/Feedback.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import { DEMO_MODE } from '../config/env.js';
import AccountPage from '../features/account/AccountPage.jsx';
import ManagePage from '../features/admin/ManagePage.jsx';
import BookingsPage from '../features/bookings/BookingsPage.jsx';
import DiscoverPage from '../features/events/DiscoverPage.jsx';
import { navigate, useAnchorScroll } from './navigation.js';
import { PAGES } from './routes.js';
import useWorkspace from './useWorkspace.js';

export default function Workspace({ session, page, hash, theme, toggleTheme, onUnauthorized, signOut, sessionFeedback, onAccountDeleted }) {
  const [editing, setEditing] = useState(null);
  const workspace = useWorkspace(session.token, page, onUnauthorized);
  const main = useRef(null);
  const fitsViewport = page === 'bookings' || page === 'manage';
  const layoutClass = page === 'events' ? ' discover-shell' : fitsViewport ? ' workspace-viewport' : '';

  useLayoutEffect(() => {
    main.current.scrollTop = 0;
  }, [page]);
  useAnchorScroll(page === 'events' || page === 'bookings' ? hash : '');

  const adminActions = session.user.role === 'admin' ? {
    onEdit: (event) => { setEditing(event); navigate(PAGES.manage.path); },
    onAddSeats: workspace.addSeats,
    onDelete: async (eventId) => {
      if (await workspace.deleteEvent(eventId) && editing?.id === eventId) setEditing(null);
    },
  } : null;

  return (
    <div className={`app-shell theme-${theme}${layoutClass}`} id="home">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <AppHeader user={session.user} {...{ page, theme, toggleTheme, signOut }}/>
      <main id="main-content" ref={main} tabIndex={fitsViewport ? 0 : -1}>
        {page === 'events' && (
          <DiscoverPage
            events={workspace.events}
            filters={workspace.filters}
            changeFilter={workspace.changeFilter}
            resetFilters={workspace.resetFilters}
            book={workspace.book}
            refreshBookingEvent={workspace.refreshBookingEvent}
          />
        )}
        {page === 'bookings' && (
          <BookingsPage bookings={workspace.bookings} busy={workspace.busy} dark={theme === 'dark'} hash={hash}
            onCancel={DEMO_MODE ? undefined : workspace.cancelBooking} readOnly={DEMO_MODE}/>
        )}
        {page === 'manage' && adminActions && (
          <ManagePage
            events={workspace.adminEvents}
            onCancelEdit={() => setEditing(null)}
            onSave={workspace.saveEvent}
            busy={workspace.busy}
            readOnly={DEMO_MODE}
            {...{ editing, adminActions }}
          />
        )}
        {page === 'account' && (
          <AccountPage session={session} onDeleted={onAccountDeleted} onUnauthorized={onUnauthorized}/>
        )}
        <FeedbackToast feedback={workspace.feedback ?? sessionFeedback} onDismiss={workspace.clearFeedback}/>
      </main>
      <SiteFooter user={session.user} theme={theme}/>
    </div>
  );
}
