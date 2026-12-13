import React from 'react';
import { PAGES } from '../app/routes.js';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '../config/env.js';
import AppLink from './AppLink.jsx';
import Brand from './Brand.jsx';

export default function SiteFooter({ user, theme, id }) {
  const year = String(new Date().getFullYear());
  return (
    <footer className={`footer theme-${theme}`} id={id}>
      <Brand size={16}/>
      <nav className="footer-links" aria-label="Footer navigation">
        <AppLink to="/#all-events">Upcoming events</AppLink>
        {user
          ? <AppLink to={PAGES.bookings.path}>My bookings</AppLink>
          : <AppLink to={PAGES.signIn.path}>Sign in</AppLink>}
        {user && <AppLink to={PAGES.account.path}>Account</AppLink>}
        <AppLink to={PAGES.privacy.path}>Privacy</AppLink>
        <AppLink to={PAGES.terms.path}>Terms</AppLink>
        {SUPPORT_EMAIL && <a href={`mailto:${encodeURIComponent(SUPPORT_EMAIL.split('@')[0])}@${SUPPORT_EMAIL.split('@')[1]}`}>{SUPPORT_EMAIL}</a>}
        {SUPPORT_PHONE && <a href={SUPPORT_PHONE.href}>{SUPPORT_PHONE.label}</a>}
      </nav>
      <small>© <time dateTime={year}>{year}</time> Gather</small>
    </footer>
  );
}
