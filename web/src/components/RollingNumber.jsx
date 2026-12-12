import React, { useLayoutEffect, useRef } from 'react';

export default function RollingNumber({ value, format = String }) {
  const number = useRef(null);
  const previous = useRef(value);

  useLayoutEffect(() => {
    const oldValue = previous.current;
    previous.current = value;
    if (oldValue === value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const direction = value > oldValue ? 1 : -1;
    const roll = number.current.animate?.(
      [{ transform: `translateY(${direction * 80}%)`, opacity: .35 },
        { transform: 'translateY(0)', opacity: 1 }],
      { duration: 190, easing: 'cubic-bezier(.18, .8, .25, 1)' },
    );
    return () => roll?.cancel();
  }, [value]);

  return <span className="rolling-number"><span ref={number}>{format(value)}</span></span>;
}
