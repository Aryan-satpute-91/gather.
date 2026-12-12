import React from 'react';
import AppLink from './AppLink.jsx';
import Icon from './Icon.jsx';

export default function Brand({ size = 19, onNavigate }) {
  return (
    <AppLink className="brand" to="/" onClick={onNavigate} aria-label="Gather home">
      <span className="brand-mark"><Icon name="ticket" size={size}/></span>
      gather<span className="brand-period">.</span>
    </AppLink>
  );
}
