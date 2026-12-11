import React from 'react';
import Icon from '../../components/Icon.jsx';
import CategorySelect from './CategorySelect.jsx';

export default function EventFilters({ filters, onChange }) {
  const change = (key) => (event) => onChange(key, event.target.value);
  return (
    <section className="filter-panel" aria-label="Event filters">
      <label className="search-box">
        <Icon name="search"/>
        <span className="filter-field">
          <span>Search events</span>
          <input value={filters.q} onChange={change('q')} type="search"/>
        </span>
      </label>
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
        <label className="filter-field"><span>Min. price</span><input aria-label="Minimum price" type="number" min="0" step="0.01" value={filters.minPrice} onChange={change('minPrice')}/></label>
        <span aria-hidden="true">—</span>
        <label className="filter-field"><span>Max. price</span><input aria-label="Maximum price" type="number" min="0" step="0.01" value={filters.maxPrice} onChange={change('maxPrice')}/></label>
      </div>
    </section>
  );
}
