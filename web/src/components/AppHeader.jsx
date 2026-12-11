import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NAVIGATION_PAGES, PAGES } from '../app/routes.js';
import AppLink from './AppLink.jsx';
import Brand from './Brand.jsx';
import Icon from './Icon.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const MOBILE_NAV = '(max-width: 800px)';

export default function AppHeader({ user, page, theme, toggleTheme, signOut }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia(MOBILE_NAV).matches);
  const header = useRef(null);
  const toggle = useRef(null);
  const navigation = useRef(null);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => { setMenuOpen(false); }, [page]);

  useEffect(() => {
    const screen = window.matchMedia(MOBILE_NAV);
    function resize() {
      setMobile(screen.matches);
      if (!screen.matches) setMenuOpen(false);
    }
    screen.addEventListener('change', resize);
    return () => screen.removeEventListener('change', resize);
  }, []);

  useLayoutEffect(() => {
    const nav = navigation.current;
    if (!nav || mobile) return;
    const active = nav.querySelector('[aria-current="page"]');
    function placeMarker() {
      const track = nav.getBoundingClientRect();
      const tab = active?.getBoundingClientRect();
      nav.style.setProperty('--nav-marker-x', `${tab ? tab.left - track.left : 0}px`);
      nav.style.setProperty('--nav-marker-width', `${tab?.width ?? 0}px`);
    }
    placeMarker();
    const observer = new ResizeObserver(placeMarker);
    observer.observe(nav);
    for (const link of nav.children) observer.observe(link);
    return () => observer.disconnect();
  }, [page, mobile, user?.role]);

  useEffect(() => {
    if (!menuOpen) return;
    function outside(event) {
      if (!header.current?.contains(event.target)) setMenuOpen(false);
    }
    function escape(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        toggle.current?.focus();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [menuOpen]);

  return (
    <header className="topbar" ref={header}>
      <Brand onNavigate={closeMenu}/>
      <div className="user-tools">
        <ThemeToggle theme={theme} onToggle={toggleTheme}/>
        {user && <>
          <span className="user-greeting">Hi, {user.name.split(' ')[0]}</span>
          <span className="avatar" aria-hidden="true">{user.name[0]?.toUpperCase()}</span>
          <button className="icon-button button-icon" onClick={signOut} aria-label="Sign out" title="Sign out">
            <Icon name="logout"/>
          </button>
          <button
            type="button" className="icon-button button-icon menu-toggle" ref={toggle}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-controls="main-navigation"
            aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}
          >
            <Icon name={menuOpen ? 'close' : 'menu'}/>
          </button>
        </>}
      </div>
      {user && (
        <nav ref={navigation} id="main-navigation" className="main-nav" aria-label="Main navigation"
          data-open={menuOpen} inert={mobile && !menuOpen}>
          {NAVIGATION_PAGES.filter((key) => !PAGES[key].admin || user.role === 'admin').map((key) => (
            <AppLink
              key={key} to={PAGES[key].path}
              className={page === key ? 'nav-item active' : 'nav-item'}
              aria-current={page === key ? 'page' : undefined}
              onClick={closeMenu}
            >
              {PAGES[key].label}
            </AppLink>
          ))}
        </nav>
      )}
    </header>
  );
}
