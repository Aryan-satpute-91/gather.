import React from 'react';
import AppHeader from '../components/AppHeader.jsx';
import AppLink from '../components/AppLink.jsx';
import Icon from '../components/Icon.jsx';
import SiteFooter from '../components/SiteFooter.jsx';

export default function StatusPage({ page, user, theme, toggleTheme, signOut }) {
  const missing = page === 'notFound';
  return (
    <div className={`app-shell status-shell theme-${theme}`}>
      <AppHeader {...{ user, page, theme, toggleTheme, signOut }}/>
      <main className="status-page" id="main-content">
        <p className="status-code">{missing ? '404' : '403'}</p>
        <h1>{missing ? 'We couldn’t find that page.' : 'This page is for event administrators.'}</h1>
        <p>{missing ? 'Try returning to Discover to find upcoming events.' : 'You can still browse and book upcoming events.'}</p>
        <AppLink className="button button-dark" to="/">Back to Discover <Icon name="arrow" size={16}/></AppLink>
      </main>
      <SiteFooter user={user} theme={theme}/>
    </div>
  );
}
