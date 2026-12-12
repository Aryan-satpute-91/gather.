import React from 'react';

export default function ThemeToggle({ theme, onToggle }) {
  const dark = theme === 'dark';
  const label = `Switch to ${dark ? 'light' : 'dark'} mode`;
  return (
    <button className="theme-toggle button-secondary" onClick={onToggle} aria-label={label} title={label}>
      <span className="theme-icon" key={theme} aria-hidden="true">{dark ? '☼' : '☾'}</span>
      <span>{dark ? 'Light' : 'Dark'}</span>
    </button>
  );
}
