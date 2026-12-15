import { useId, useMemo, useState } from 'react';
import { searchMedicationCatalog } from '../lib/medications.js';
import '../styles/medication-autocomplete.css';

/**
 * FURTHER — medication-name autocomplete
 *
 * Selecting Enbrel saves "Enbrel". Selecting Etanercept saves "Etanercept".
 * Editing the input again clears the catalog association (free-text entry).
 * This does not imply two listed medicines are interchangeable.
 */
export default function MedicationAutocomplete({
  value = '',
  onChange,
  onSelect,
  catalog = [],
  selectedId = '',
  label = 'Medication name',
  placeholder = 'e.g. Enbrel',
  hint = 'Enter the name shown on your prescription label.',
  showHint = true,
}) {
  const inputId = useId();
  const listId = useId();
  const [focused, setFocused] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const matches = useMemo(() => searchMedicationCatalog(catalog, value), [catalog, value]);
  const isOpen = focused && value.trim().length >= 2 && matches.length > 0;
  const selectedEntry = selectedId
    ? catalog.find((entry) => entry.catalogId === selectedId && entry.name === value)
    : null;
  const isSelected = Boolean(selectedEntry);

  function choose(entry) {
    onSelect(entry);
    setFocused(false);
    setHighlighted(-1);
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      setFocused(false);
      setHighlighted(-1);
      return;
    }

    if (event.key === 'ArrowDown' && matches.length > 0) {
      event.preventDefault();
      setFocused(true);
      setHighlighted((index) => (index + 1) % matches.length);
    } else if (event.key === 'ArrowUp' && matches.length > 0) {
      event.preventDefault();
      setFocused(true);
      setHighlighted((index) => index <= 0 ? matches.length - 1 : index - 1);
    } else if (event.key === 'Enter' && isOpen) {
      event.preventDefault();
      choose(matches[highlighted >= 0 ? highlighted : 0]);
    }
  }

  return (
    <div className="medication-autocomplete mobile-field">
      <label htmlFor={inputId}>{label}</label>

      <div className="medication-autocomplete__anchor">
        <input
          id={inputId}
          type="text"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          required
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listId : undefined}
          aria-activedescendant={isOpen && highlighted >= 0 ? `${listId}-item-${highlighted}` : undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); setHighlighted(-1); }}
          onChange={(event) => {
            onChange(event.target.value);
            setFocused(true);
            setHighlighted(-1);
          }}
          onKeyDown={handleKeyDown}
        />

        {isOpen && (
          <ul id={listId} className="medication-autocomplete__list" role="listbox" aria-label="Medication suggestions">
            {matches.map((entry, index) => (
              <li
                key={`${entry.catalogId}:${entry.nameType}:${entry.name}`}
                id={`${listId}-item-${index}`}
                role="option"
                aria-selected={index === highlighted}
              >
                <button
                  type="button"
                  className={index === highlighted ? 'is-highlighted' : ''}
                  onPointerDown={(event) => {
                    // Select before the input loses focus.
                    event.preventDefault();
                    choose(entry);
                  }}
                  onClick={() => choose(entry)}
                >
                  <strong>{entry.name}</strong>
                  <small>{entry.nameType === 'brand' && entry.genericName ? `Generic: ${entry.genericName}` : 'Generic name'}</small>
                </button>
              </li>
            ))}
          </ul>
        )}

        {focused && value.trim().length >= 2 && matches.length === 0 && (
          <p className="medication-autocomplete__empty" role="status">
            No catalog name matches. You can still type your medication manually.
          </p>
        )}
      </div>

      {showHint && (
        <p className="mobile-field-hint">
          {isSelected
            ? selectedEntry.nameType === 'brand' && selectedEntry.genericName
              ? `Generic name: ${selectedEntry.genericName}. ${selectedEntry.isVerified ? 'Catalog name reviewed.' : 'Research entry — requires final review.'}`
              : selectedEntry.isVerified ? 'Catalog name reviewed.' : 'Research entry — requires final review.'
            : hint}
        </p>
      )}
    </div>
  );
}
