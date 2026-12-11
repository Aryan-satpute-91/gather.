import React from 'react';
import AppLink from './AppLink.jsx';
import Icon from './Icon.jsx';

export default function Brand({ inverse = false, size = 19, onNavigate }) {
  return (
    <AppLink className={inverse ? 'brand brand-light' : 'brand'} to="/" onClick={onNavigate} aria-label="Gather home">
      <span className="brand-mark"><Icon name="ticket" size={size}/></span>
      gather<span className="brand-period">.</span>
    </AppLink>
  );
}
