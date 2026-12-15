import MedicationBadge from './MedicationBadge.jsx';
import { BADGE_OPTIONS } from '../lib/badge-artwork.js';
import { BADGE_INK_COLORS, BADGE_PAPER_COLORS, DEFAULT_BADGE_INK, DEFAULT_BADGE_PAPER } from '../lib/badge-palette.js';

const LABELS = Object.fromEntries(BADGE_OPTIONS.map(option => [option.id, option.label]));

/** Compact badge editor: same hexagonal swatch shape as the Figma reference. */
export default function SvgBadgePicker({ medicine, setValue }) {
  const chosenDesign = BADGE_OPTIONS.some(option => option.id === medicine.badgeDesign) ? medicine.badgeDesign : BADGE_OPTIONS[0].id;
  const chosenInk = medicine.badgeColor || DEFAULT_BADGE_INK;
  const chosenPaper = medicine.badgeBackgroundColor || DEFAULT_BADGE_PAPER;
  const inverse = Boolean(medicine.badgeInverse);

  return (
    <div className="svg-badge-picker" aria-label="Customize medication badge">
      <div className="svg-badge-picker__carousel" aria-label="Choose a badge design">
        <button type="button" className="svg-badge-picker__carousel-arrow" aria-label="Previous badge design"
          onClick={() => setValue('badgeDesign', BADGE_OPTIONS[(Math.max(0, BADGE_OPTIONS.findIndex(option => option.id === chosenDesign)) + BADGE_OPTIONS.length - 1) % BADGE_OPTIONS.length].id)}>‹</button>
        <div className="svg-badge-picker__hero" aria-live="polite" aria-atomic="true">
          <MedicationBadge medicine={{ ...medicine, badgeDesign: chosenDesign }} large anchoredPreview />
          <span className="sr-only">{LABELS[chosenDesign] || 'Badge'} design</span>
        </div>
        <button type="button" className="svg-badge-picker__carousel-arrow" aria-label="Next badge design"
          onClick={() => setValue('badgeDesign', BADGE_OPTIONS[(Math.max(0, BADGE_OPTIONS.findIndex(option => option.id === chosenDesign)) + 1) % BADGE_OPTIONS.length].id)}>›</button>
      </div>
      <div className="svg-badge-picker__palette">
        <div className="svg-badge-picker__colors" role="group" aria-label="Badge background color">
          {BADGE_PAPER_COLORS.map(color => (
            <button key={color} type="button" className="svg-badge-picker__swatch"
              style={{ '--badge-option-color': color }}
              aria-label={`Background color ${color}`} title={color}
              aria-pressed={chosenPaper.toLowerCase() === color.toLowerCase()}
              onClick={() => setValue('badgeBackgroundColor', color)}>
              <svg className="svg-badge-picker__swatch-icon" viewBox="0 0 100 112" aria-hidden="true" focusable="false">
                <path d="M 58.6 8.1 L 85.4 23.9 Q 94 29 94 39 L 94 73 Q 94 83 85.4 88.1 L 58.6 103.9 Q 50 109 41.4 103.9 L 14.6 88.1 Q 6 83 6 73 L 6 39 Q 6 29 14.6 23.9 L 41.4 8.1 Q 50 3 58.6 8.1 Z" fill={color} stroke={chosenPaper === color ? '#274c39' : 'none'} strokeWidth="4"/>
              </svg>
            </button>
          ))}
        </div>
      </div>
      <div className="svg-badge-picker__palette">
        <div className="svg-badge-picker__colors" role="group" aria-label="Badge icon and border color">
          {BADGE_INK_COLORS.map(color => (
            <button key={color} type="button" className="svg-badge-picker__swatch"
              style={{ '--badge-option-color': color }}
              aria-label={`Icon and border color ${color}`} title={color}
              aria-pressed={chosenInk.toLowerCase() === color.toLowerCase()}
              onClick={() => setValue('badgeColor', color)}>
              <svg className="svg-badge-picker__swatch-icon" viewBox="0 0 100 112" aria-hidden="true" focusable="false">
                <path d="M 58.6 8.1 L 85.4 23.9 Q 94 29 94 39 L 94 73 Q 94 83 85.4 88.1 L 58.6 103.9 Q 50 109 41.4 103.9 L 14.6 88.1 Q 6 83 6 73 L 6 39 Q 6 29 14.6 23.9 L 41.4 8.1 Q 50 3 58.6 8.1 Z" fill={color} stroke={chosenInk === color ? '#ffffff' : 'none'} strokeWidth="4"/>
              </svg>
            </button>
          ))}
        </div>
      </div>
      <div className="svg-badge-picker__inverse-group">
        <span className="svg-badge-picker__inverse-caption" id="badge-inverse-label">Inverse color</span>
        <label className="svg-badge-picker__inverse-row" title="Inverse badge colors">
          <input type="checkbox" className="svg-badge-picker__inverse-input"
            aria-labelledby="badge-inverse-label" checked={inverse}
            onChange={event => setValue('badgeInverse', event.target.checked)} />
          <span className="svg-badge-picker__inverse-switch" aria-hidden="true" />
        </label>
      </div>
    </div>
  );
}
