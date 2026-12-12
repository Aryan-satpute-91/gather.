import React from 'react';
import { navigate } from '../app/navigation.js';

export default function AppLink({ to, onClick, preserveScroll = false, ...props }) {
  return (
    <a
      href={to}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || props.target || event.button !== 0 || event.metaKey ||
            event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigate(to, { preserveScroll });
      }}
    />
  );
}
