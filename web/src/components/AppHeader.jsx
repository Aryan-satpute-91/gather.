import React from 'react';
import Brand from './Brand.jsx';
import Icon from './Icon.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const PAGES = [
  { id: 'events', title: 'Discover' },
  { id: 'bookings', title: 'My bookings' },
  { id: 'manage', title: 'Manage events', admin: true },
];

export default function AppHeader({ user, page, openPage, theme, toggleTheme, signOut }) {
  return (
    <header className="topbar">
      <Brand/>
      <nav className="main-nav" aria-label="Main navigation">
        {PAGES.filter((item) => !item.admin || user.role === 'admin').map((item) => (
          <button
            key={item.id}
            className={page === item.id ? 'nav-item active' : 'nav-item'}
            aria-current={page === item.id ? 'page' : undefined}
            onClick={() => openPage(item.id)}
          >
            {item.title}
          </button>
        ))}
      </nav>
      <div className="user-tools">
        <ThemeToggle theme={theme} onToggle={toggleTheme}/>
        <span className="user-greeting">Hi, {user.name.split(' ')[0]}</span>
        <span className="avatar" aria-hidden="true">{user.name[0]?.toUpperCase()}</span>
        <button className="icon-button" onClick={signOut} aria-label="Sign out" title="Sign out">
          <Icon name="logout"/>
        </button>
      </div>
    </header>
  );
}
