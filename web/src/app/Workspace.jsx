import React, { useState } from 'react';
import AppHeader from '../components/AppHeader.jsx';
import Brand from '../components/Brand.jsx';
import { FeedbackToast } from '../components/Feedback.jsx';
import ManagePage from '../features/admin/ManagePage.jsx';
import BookingsPage from '../features/bookings/BookingsPage.jsx';
import DiscoverPage from '../features/events/DiscoverPage.jsx';
import useWorkspace from './useWorkspace.js';

export default function Workspace({ session, theme, toggleTheme, onUnauthorized, signOut }) {
  const [page, setPage] = useState('events');
  const [editing, setEditing] = useState(null);
  const workspace = useWorkspace(session.token, page, onUnauthorized);

  function openPage(nextPage) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  const adminActions = session.user.role === 'admin' ? {
    onEdit: (event) => { setEditing(event); openPage('manage'); },
    onAddSeats: workspace.addSeats,
    onDelete: async (eventId) => {
      if (await workspace.deleteEvent(eventId) && editing?.id === eventId) setEditing(null);
    },
  } : null;

  return (
    <div className={`app-shell theme-${theme}${page === 'events' ? ' discover-shell' : ''}`} id="home">
      <AppHeader user={session.user} {...{ page, openPage, theme, toggleTheme, signOut }}/>
      <main>
        {page === 'events' && (
          <DiscoverPage
            events={workspace.events}
            filters={workspace.filters}
            changeFilter={workspace.changeFilter}
            busy={workspace.busy}
            onBook={workspace.book}
            {...{ theme, adminActions }}
          />
        )}
        {page === 'bookings' && (
          <BookingsPage bookings={workspace.bookings} busy={workspace.busy} onCancel={workspace.cancelBooking} onExplore={() => openPage('events')}/>
        )}
        {page === 'manage' && adminActions && (
          <ManagePage
            events={workspace.adminEvents}
            onCancelEdit={() => setEditing(null)}
            onSave={workspace.saveEvent}
            busy={workspace.busy}
            {...{ editing, adminActions }}
          />
        )}
        <FeedbackToast feedback={workspace.feedback} onDismiss={workspace.clearFeedback}/>
      </main>
      <footer className="footer">
        <Brand size={16}/>
        <span>Make time for the things that make you feel alive.</span>
        <span>© GATHER {new Date().getFullYear()}</span>
      </footer>
    </div>
  );
}
