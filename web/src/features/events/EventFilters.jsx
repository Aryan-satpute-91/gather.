import React, { useId, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import InteractiveHoverButton from '../../components/ui/InteractiveHoverButton.jsx';
import CategoryFilter from './CategoryFilter.jsx';

const DATE_FIELDS = [{ key: 'from', label: 'From' }, { key: 'to', label: 'To' }];
const PRICE_FIELDS = [{ key: 'minPrice', label: 'Minimum price' }, { key: 'maxPrice', label: 'Maximum price' }];
const TEXT_FIELDS = [{ key: 'name', label: 'Event name' }, { key: 'venue', label: 'Venue' }];

export default function EventFilters({ filters, onChange, onReset, onSearch }) {
  const [rangesOpen, setRangesOpen] = useState(false);
  const rangesId = useId();
  const searchInput = useRef(null);
  const hasFilters = Object.values(filters).some(Boolean);
  const detailCount = [...TEXT_FIELDS, ...DATE_FIELDS, ...PRICE_FIELDS].filter(({ key }) => filters[key]).length;
  const change = (key) => (event) => onChange(key, event.target.value);
  const dates = DATE_FIELDS.map(({ key, label }) => (
    <label className="filter-field" key={key}>
      <span>{label}</span>
      <input aria-label={`${label} date`} type="date" value={filters[key]} onChange={change(key)}/>
    </label>
  ));
  const prices = PRICE_FIELDS.map(({ key, label }) => (
    <label className="filter-field" key={key}>
      <span>{label}</span>
      <span className="filter-price-input">
        <span aria-hidden="true">$</span>
        <input aria-label={`${label} (USD)`} type="number" min="0" step="0.01" value={filters[key]} onChange={change(key)}/>
      </span>
    </label>
  ));

  return (
    <section className="filter-panel" aria-label="Event filters" data-filtered={hasFilters}>
      <form className="search-box" role="search" aria-label="Events" onSubmit={(event) => {
        event.preventDefault();
        onSearch();
      }}>
        <label className="filter-field">
          <span>Search events</span>
          <span className="filter-search-input">
            <Icon name="search"/>
            <input ref={searchInput} value={filters.q} onChange={change('q')} type="search"/>
          </span>
        </label>
        <InteractiveHoverButton className="filter-search-submit" type="submit">Search</InteractiveHoverButton>
      </form>
      <CategoryFilter value={filters.category} onChange={(category) => onChange('category', category)}/>
      <button
        className="button-secondary filter-disclosure" type="button"
        aria-expanded={rangesOpen} aria-controls={rangesId} onClick={() => setRangesOpen((open) => !open)}
      >
        More filters{detailCount > 0 && <span>({detailCount})</span>} <Icon name="chevron-down" size={14}/>
      </button>
      {hasFilters && (
        <button className="button-secondary filter-clear" type="button" onClick={() => {
          onReset();
          searchInput.current?.focus();
        }}>Clear filters</button>
      )}
      <div className="filter-ranges" id={rangesId} hidden={!rangesOpen}>
        <fieldset className="filter-range">
          <legend>Event details</legend>
          <div className="filter-range-fields">
            {TEXT_FIELDS.map(({ key, label }) => (
              <label key={key} className="filter-field">
                <span>{label}</span>
                <input type="search" maxLength={200} value={filters[key]} onChange={change(key)}/>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="filter-range">
          <legend>Dates</legend>
          <div className="filter-range-fields">{dates}</div>
        </fieldset>
        <fieldset className="filter-range">
          <legend>Price</legend>
          <div className="filter-range-fields">{prices}</div>
        </fieldset>
      </div>
    </section>
  );
}
