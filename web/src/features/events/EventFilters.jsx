import React from 'react';
import Icon from '../../components/Icon.jsx';
import CategorySelect from './CategorySelect.jsx';

export default function EventFilters({ filters, onChange }) {
  const change = (key) => (event) => onChange(key, event.target.value);
  return (
    <section className="filter-panel" aria-label="Event filters">
      <div className="search-box">
        <Icon name="search"/>
        <input value={filters.q} onChange={change('q')} placeholder="Search events, places, ideas" aria-label="Search events"/>
      </div>
      <CategorySelect aria-label="Category" includeAll value={filters.category} onChange={(category) => onChange('category', category)}/>
      <label className="filter-date">
        <span>From</span>
        <input aria-label="From date" type="date" value={filters.from} onChange={change('from')}/>
      </label>
      <label className="filter-date">
        <span>To</span>
        <input aria-label="To date" type="date" value={filters.to} onChange={change('to')}/>
      </label>
      <div className="price-filters">
        <input aria-label="Minimum price" type="number" min="0" step="0.01" placeholder="$ Min" value={filters.minPrice} onChange={change('minPrice')}/>
        <span aria-hidden="true">—</span>
        <input aria-label="Maximum price" type="number" min="0" step="0.01" placeholder="$ Max" value={filters.maxPrice} onChange={change('maxPrice')}/>
      </div>
    </section>
  );
}
