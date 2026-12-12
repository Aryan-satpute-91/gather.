import React from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';

export default function InteractiveHoverButton({ as: Element = 'button', type = 'button', direction = 'right', className = '', children, ...props }) {
  const Arrow = direction === 'down' ? ArrowDown : ArrowRight;

  return (
    <Element className={`button button-accent interactive-hover-button ${className}`}
      type={Element === 'button' ? type : undefined} data-direction={direction} {...props}>
      <span className="interactive-hover-label">
        {children}{direction === 'down' && <Arrow size={16} aria-hidden="true"/>}
      </span>
      <span className="interactive-hover-reveal" aria-hidden="true" data-label={children}>
        <Arrow size={16}/>
      </span>
    </Element>
  );
}
