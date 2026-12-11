import React from 'react';
import Icon from '../../components/Icon.jsx';
import CategorySelect from './CategorySelect.jsx';

const DATE_FIELDS = [{ key: 'from', label: 'From' }, { key: 'to', label: 'To' }];
const PRICE_FIELDS = [{ key: 'minPrice', label: 'Minimum price' }, { key: 'maxPrice', label: 'Maximum price' }];

export default function EventFilters({ filters, onChange, onReset, grouped = false }) {
  const change = (key) => (event) => onChange(key, event.target.value);
  const dates = DATE_FIELDS.map(({ key, label }) => (
    <label className="filter-field" key={key}>
      <span>{label}</span>
      <input aria-label={`${label} date`} type="date" value={filters[key]} onChange={change(key)}/>
    </label>
  ));
  const prices = PRICE_FIELDS.map(({ key, label }) => {
    const input = <input
      aria-label={grouped ? `${label} (USD)` : undefined}
      type="number" min="0" step="0.01" value={filters[key]} onChange={change(key)}
    />;
    return (
      <label className="filter-field" key={key}>
        <span>{label}</span>
        {grouped ? (
          <span className="filter-price-input"><span aria-hidden="true">$</span>{input}</span>
        ) : input}
      </label>
    );
  });

  return (
    <section className={grouped ? 'filter-panel filter-panel-grouped' : 'filter-panel'} aria-label="Event filters">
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
      {grouped ? (
        <>
          <button className="button-secondary filter-clear" type="button" onClick={onReset}>Clear filters</button>
          <div className="filter-ranges">
            <fieldset className="filter-range">
              <legend>Dates</legend>
              <div className="filter-range-fields">{dates}</div>
            </fieldset>
            <fieldset className="filter-range">
              <legend>Price</legend>
              <div className="filter-range-fields">{prices}</div>
            </fieldset>
          </div>
        </>
      ) : <>{dates}{prices}</>}
    </section>
  );
}
