import React from 'react';
import Icon from './Icon.jsx';

export default function Brand({ inverse = false, size = 19 }) {
  return (
    <a className={inverse ? 'brand brand-light' : 'brand'} href="#home">
      <span className="brand-mark"><Icon name="ticket" size={size}/></span>
      gather<span className="brand-period">.</span>
    </a>
  );
}
