import React from 'react';
import { Moon, Sun } from 'lucide-react';

export default function ThemeToggle({ theme, onToggle, compact = false }) {
  const dark = theme === 'dark';
  const label = `Switch to ${dark ? 'light' : 'dark'} mode`;
  const CompactIcon = dark ? Sun : Moon;
  return (
    <button className="theme-toggle button-secondary" type="button" data-state={theme}
      onClick={onToggle} aria-label={label} title={label}>
      {compact ? <CompactIcon size={14} aria-hidden="true"/> : <span className="theme-sky" aria-hidden="true">
        <span className="theme-sky-night"/>
        <span className="theme-sky-day"/>
        <span className="theme-body theme-moon"><Moon size={15} fill="currentColor"/></span>
        <span className="theme-body theme-sun"><Sun size={17}/></span>
      </span>}
      <span className="theme-toggle-label">{dark ? 'Light' : 'Dark'}</span>
    </button>
  );
}
