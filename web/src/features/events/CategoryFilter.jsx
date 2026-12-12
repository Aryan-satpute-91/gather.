import React from 'react';
import { Combobox } from '@base-ui/react/combobox';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { EVENT_CATEGORIES } from './eventFields.js';

const ALL_CATEGORIES = { label: 'All categories', value: '' };
const categoryOptions = [ALL_CATEGORIES, ...EVENT_CATEGORIES.map((value) => ({
  label: value[0].toUpperCase() + value.slice(1), value,
}))];
const categoryLabel = (item) => item.label;
const categoryValue = (item) => item.value;

export default function CategoryFilter({ value, onChange }) {
  const selected = categoryOptions.find((item) => item.value === value) ?? ALL_CATEGORIES;

  return (
    <div className="filter-field filter-category">
      <Combobox.Root items={categoryOptions} value={selected} itemToStringLabel={categoryLabel}
        itemToStringValue={categoryValue} onValueChange={(item) => onChange(item?.value ?? '')}>
        <Combobox.Label className="filter-label">Category</Combobox.Label>
        <Combobox.Trigger className="category-filter-button">
          <span className="category-filter-value"><Combobox.Value/></span>
          <Combobox.Icon><ChevronsUpDown size={15} aria-hidden="true"/></Combobox.Icon>
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner className="category-positioner" sideOffset={6} collisionPadding={12}>
            <Combobox.Popup className="category-popup" aria-label="Event categories">
              <div className="category-search">
                <Search size={16} aria-hidden="true"/>
                <Combobox.Input aria-label="Search categories" placeholder="Search categories"/>
              </div>
              <Combobox.Empty className="category-empty">No matching categories.</Combobox.Empty>
              <Combobox.List className="category-options">
                {(item) => (
                  <Combobox.Item className="category-option" key={item.value} value={item}>
                    <span>{item.label}</span>
                    <Combobox.ItemIndicator><Check size={16} aria-hidden="true"/></Combobox.ItemIndicator>
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    </div>
  );
}
