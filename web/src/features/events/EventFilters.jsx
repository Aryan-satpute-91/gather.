import React from 'react';
import Icon from '../../components/Icon.jsx';
import CategorySelect from './CategorySelect.jsx';

export default function EventFilters({ filters, onChange }) {
  const change = (key) => (event) => onChange(key, event.target.value);
  return (
    <section className="filter-panel" aria-label="Event filters">
      <label className="filter-field search-box">
        <span>Search events</span>
        <span className="filter-search-input">
          <Icon name="search"/>
          <input value={filters.q} onChange={change('q')} type="search"/>
        </span>
      </label>
      <label className="filter-field filter-category">
        <span>Category</span>
        <CategorySelect includeAll value={filters.category} onChange={(category) => onChange('category', category)}/>
      </label>
      <label className="filter-field">
        <span>From</span>
        <input aria-label="From date" type="date" value={filters.from} onChange={change('from')}/>
      </label>
      <label className="filter-field">
        <span>To</span>
        <input aria-label="To date" type="date" value={filters.to} onChange={change('to')}/>
      </label>
      <label className="filter-field">
        <span>Minimum price</span>
        <input type="number" min="0" step="0.01" value={filters.minPrice} onChange={change('minPrice')}/>
      </label>
      <label className="filter-field">
        <span>Maximum price</span>
        <input type="number" min="0" step="0.01" value={filters.maxPrice} onChange={change('maxPrice')}/>
      </label>
    </section>
  );
}
