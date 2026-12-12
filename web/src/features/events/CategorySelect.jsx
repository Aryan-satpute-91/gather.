import React from 'react';
import { EVENT_CATEGORIES } from './eventFields.js';

export default function CategorySelect({ value, onChange, ...props }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} {...props}>
      {value && !EVENT_CATEGORIES.includes(value) && <option value={value}>{value}</option>}
      {EVENT_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
    </select>
  );
}
