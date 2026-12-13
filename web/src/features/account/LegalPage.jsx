import React from 'react';
import { PAGES } from '../../app/routes.js';
import AppLink from '../../components/AppLink.jsx';
import Brand from '../../components/Brand.jsx';
import PageTitle from '../../components/PageTitle.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import { SUPPORT_EMAIL, TURNSTILE_SITE_KEY } from '../../config/env.js';

export default function LegalPage({ page, user, theme, toggleTheme }) {
  const privacy = page === 'privacy';

  return (
    <div className={`app-shell theme-${theme}`}>
      <header className="legal-header"><Brand/><ThemeToggle theme={theme} onToggle={toggleTheme}/></header>
      <main id="main-content">
        <article className="page-section legal-page">
          <PageTitle title={privacy ? 'Privacy' : 'Terms'} description={PAGES[page].description}/>
          {privacy ? (
            <>
              <h2>Data Gather uses</h2>
              <p>Gather stores your name, email, password hash, and bookings to provide account access, reserve seats, and show your booking history. The service uses temporary request counters to protect these features from abuse.</p>
              <h2>Storage and sharing</h2>
              <p>Gather keeps your account and bookings in its database until you delete your account. Operational logs and backups follow the hosting operator’s retention settings. Your browser stores your session and appearance preference. The page loads fonts from Google Fonts.</p>
              {TURNSTILE_SITE_KEY && <p>Cloudflare Turnstile processes a signup verification challenge before an account is created.</p>}
              <h2>Your choices</h2>
              <p>Use <AppLink to={PAGES.account.path}>Account</AppLink> to delete your profile and bookings. Signing out ends the current session.</p>
            </>
          ) : (
            <>
              <h2>Reservations</h2>
              <p>Bookings reduce available seats when confirmed. You can cancel upcoming bookings in <AppLink to={PAGES.bookings.path}>My bookings</AppLink> before the event starts.</p>
              <h2>Demo checkout</h2>
              <p>Checkout simulates payment with a test card. No money is charged. The listed total is shown before you confirm.</p>
            </>
          )}
          {SUPPORT_EMAIL && <p>Contact <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> for help or to report a security issue.</p>}
        </article>
      </main>
      <SiteFooter user={user} theme={theme}/>
    </div>
  );
}
