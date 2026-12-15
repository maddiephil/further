import { RotateCcw } from 'lucide-react';
import MedicationBadge from './MedicationBadge.jsx';
import { BADGE_DEFAULTS } from '../lib/badge.js';

function RangeField({ id, label, value, min, max, step = 1, onChange, valueSuffix = '' }) {
  return (
    <label className="badge-slider" htmlFor={id}>
      <span className="badge-slider__label">{label}</span>
      <strong className="badge-slider__value">{value}{valueSuffix}</strong>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--range-progress': `${((value - min) / (max - min)) * 100}%` }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

export default function BadgeBuilder({ medicine, setValue, colors, idPrefix = 'badge-builder', compactMobile = false }) {
  const resetToBase = () => {
    Object.entries(BADGE_DEFAULTS).forEach(([field, value]) => {
      setValue(field, value);
    });
  };

  return (
    <div className={`badge-builder-panel ${compactMobile ? 'badge-builder-panel--reference' : ''}`}>
      <div className="badge-preview-card">
        <MedicationBadge medicine={{ ...medicine, name: medicine.name || 'Medication' }} large />
        {!compactMobile && (
          <div className="badge-preview-card__text">
            <span>Live preview</span>
          </div>
        )}
      </div>

      <div className="badge-builder-controls">
        <div className="badge-field-block">
          {!compactMobile && (
            <div className="badge-field-block__header">
              <span className="field-label">Star color</span>
            </div>
          )}
          <div className="badge-color-picker" role="group" aria-label="Badge colors">
            {colors.map((color) => (
              <button
                key={color}
                type="button"
                className={`badge-color-swatch ${medicine.badgeColor === color ? 'is-selected' : ''}`}
                style={{ '--swatch-color': color }}
                onClick={() => setValue('badgeColor', color)}
                aria-label={`Use ${color} as the star color`}
                aria-pressed={medicine.badgeColor === color}
                title={color}
              />
            ))}
          </div>
        </div>

        <div className="badge-field-block">
          {compactMobile ? (
            <div className="badge-radio-row" role="group" aria-label="Star style">
              <button
                type="button"
                className={`badge-radio-option ${medicine.badgeStyle !== 'outline' ? 'is-selected' : ''}`}
                onClick={() => setValue('badgeStyle', 'filled')}
                aria-pressed={medicine.badgeStyle !== 'outline'}
              >
                <span className="badge-radio-indicator" aria-hidden="true" />
                <span>Fill</span>
              </button>
              <button
                type="button"
                className={`badge-radio-option ${medicine.badgeStyle === 'outline' ? 'is-selected' : ''}`}
                onClick={() => setValue('badgeStyle', 'outline')}
                aria-pressed={medicine.badgeStyle === 'outline'}
              >
                <span className="badge-radio-indicator" aria-hidden="true" />
                <span>Unfilled</span>
              </button>
            </div>
          ) : (
            <>
              <span className="field-label">Star style</span>
              <div className="badge-toggle-row" role="group" aria-label="Star style">
                <button
                  type="button"
                  className={`badge-toggle ${medicine.badgeStyle !== 'outline' ? 'is-selected' : ''}`}
                  onClick={() => setValue('badgeStyle', 'filled')}
                  aria-pressed={medicine.badgeStyle !== 'outline'}
                >
                  Filled
                </button>
                <button
                  type="button"
                  className={`badge-toggle ${medicine.badgeStyle === 'outline' ? 'is-selected' : ''}`}
                  onClick={() => setValue('badgeStyle', 'outline')}
                  aria-pressed={medicine.badgeStyle === 'outline'}
                >
                  Outline
                </button>
              </div>
            </>
          )}
        </div>

        <div className="badge-slider-grid">
          <RangeField
            id={`${idPrefix}-points`}
            label="Star points"
            value={medicine.badgePoints || BADGE_DEFAULTS.badgePoints}
            min={3}
            max={16}
            onChange={(value) => setValue('badgePoints', value)}
          />
          <RangeField
            id={`${idPrefix}-length`}
            label="Point length"
            value={medicine.badgePointLength || BADGE_DEFAULTS.badgePointLength}
            min={20}
            max={85}
            onChange={(value) => setValue('badgePointLength', value)}
            valueSuffix="%"
          />
          <RangeField
            id={`${idPrefix}-curve`}
            label="Inner curve"
            value={medicine.badgeInnerCurve ?? BADGE_DEFAULTS.badgeInnerCurve}
            min={0}
            max={100}
            onChange={(value) => setValue('badgeInnerCurve', value)}
            valueSuffix="%"
          />
        </div>

        {!compactMobile && (
          <div className="badge-builder-footer">
            <button type="button" className="btn btn-outline btn-small" onClick={resetToBase}>
              <RotateCcw size={15} /> Reset to base
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
