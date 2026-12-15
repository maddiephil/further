import { useEffect, useId, useState } from 'react';
import { buildBadgeGeometry } from '../lib/badge.js';
import { badgeArtworkSrc, BADGE_OPTIONS } from '../lib/badge-artwork.js';
import { resolveBadgeColors } from '../lib/badge-palette.js';

/**
 * Keep the current artwork visible while the next SVG finishes loading.
 * This avoids a blank frame when a newly selected badge includes embedded
 * printmaking textures. The outer, absolutely-positioned preview never moves.
 */
function BadgePreviewImage({ src }) {
  const [displayedSrc, setDisplayedSrc] = useState(src);

  useEffect(() => {
    if (src === displayedSrc) return undefined;
    const preloader = new Image();
    let active = true;
    const swap = () => {
      if (active) setDisplayedSrc(src);
    };
    preloader.onload = () => {
      if (typeof preloader.decode === 'function') {
        preloader.decode().then(swap, swap);
      } else {
        swap();
      }
    };
    // Don't blank the current badge if an image fails to load.
    preloader.src = src;
    return () => {
      active = false;
      preloader.onload = null;
    };
  }, [src, displayedSrc]);

  return <img className="med-badge__svg" src={displayedSrc} alt="" draggable="false" />;
}

/**
 * A reusable visual badge. Names and medication details are always presented
 * as text elsewhere; the badge itself isn't a medical identifier.
 */
export default function MedicationBadge({ medicine = {}, small = false, large = false, anchoredPreview = false }) {
  const rawId = useId();
  const clipId = `further-badge-clip-${rawId.replace(/:/g, '')}`;
  const className = [
    'med-badge',
    small && 'med-badge--small',
    large && 'med-badge--large',
    anchoredPreview && 'med-badge--anchored',
  ].filter(Boolean).join(' ');

  // New SVG badges are selected explicitly; old records still display
  // their previous configurable star rather than changing unexpectedly.
  const hasSvgDesign = typeof medicine.badgeDesign === 'string';
  if (hasSvgDesign) {
    const designName = BADGE_OPTIONS.find(({ id }) => id === medicine.badgeDesign)?.label || 'Blank hexagon';
    const { foreground, background } = resolveBadgeColors(medicine);
    return (
      <span className={className} role="img" aria-label={`${medicine.name || 'Medication'}: ${designName} badge`}>
        {anchoredPreview
          ? <BadgePreviewImage src={badgeArtworkSrc(medicine.badgeDesign, foreground, background, { textureEnabled: true, textureStrength: 0.68, tightCrop: true, alignOuter: true })} />
          : <img
              className="med-badge__svg"
              src={badgeArtworkSrc(medicine.badgeDesign, foreground, background, { textureEnabled: true, textureStrength: 0.68, tightCrop: true, alignOuter: false })}
              alt=""
              draggable="false"
            />}

      </span>
    );
  }

  const { color, style, hexPath, starPath, points, pointLength, innerCurve } = buildBadgeGeometry(medicine);

  return (
    <span
      className={className}
      role="img"
      aria-label={`${medicine.name || 'Medication'} badge: ${points}-point ${style} star, point length ${pointLength}%, inner curve ${innerCurve}%`}
    >
      <svg className="med-badge__svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <defs>
          <clipPath id={clipId}>
            <path d={hexPath} />
          </clipPath>
        </defs>
        {/* The hexagon's opaque fill provides the white background. */}
        <path className="med-badge__shell-fill" d={hexPath} />
        {/* Clip the star, preventing long points from escaping the shell. */}
        <g clipPath={`url(#${clipId})`}>
          <path
            className="med-badge__star"
            d={starPath}
            fill={style === 'outline' ? 'none' : color}
            stroke={style === 'outline' ? color : 'none'}
            strokeWidth={3.8}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </g>
        {/* Paint the hexagon stroke last to keep it visually on top. */}
        <path className="med-badge__shell-stroke" d={hexPath} />
      </svg>
    </span>
  );
}
