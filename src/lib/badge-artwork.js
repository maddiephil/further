import { alignedBadgeViewBox } from './badge-alignment.js';
import badgeDistressUrl from '../assets/textures/badge-distress.png?inline';
/**
 * Further's seven original Illustrator-exported SVG badges.
 * Imported as text at build time so recoloring never edits a source file.
 * Only the main preview and saved badge change color; gallery options
 * always use dark green.
 */
import blankSvg from '../assets/badges/blank.svg?raw';
import lanternSvg from '../assets/badges/lantern.svg?raw';
import toolsSvg from '../assets/badges/tools.svg?raw';
import ropeSvg from '../assets/badges/rope.svg?raw';
import birdSvg from '../assets/badges/bird.svg?raw';
import axeSvg from '../assets/badges/axe.svg?raw';
import bootSvg from '../assets/badges/boot.svg?raw';
import starSvg from '../assets/badges/star.svg?raw';

import blankInkFlecks from '../assets/textures/ink-flecks/blank.png?inline';
import lanternInkFlecks from '../assets/textures/ink-flecks/lantern.png?inline';
import toolsInkFlecks from '../assets/textures/ink-flecks/tools.png?inline';
import ropeInkFlecks from '../assets/textures/ink-flecks/rope.png?inline';
import birdInkFlecks from '../assets/textures/ink-flecks/bird.png?inline';
import axeInkFlecks from '../assets/textures/ink-flecks/axe.png?inline';
import bootInkFlecks from '../assets/textures/ink-flecks/boot.png?inline';
import starInkFlecks from '../assets/textures/ink-flecks/star.png?inline';
const BADGE_INK_FLECKS = {
  blank:blankInkFlecks, lantern:lanternInkFlecks, tools:toolsInkFlecks,
  rope:ropeInkFlecks, bird:birdInkFlecks, axe:axeInkFlecks,
  boot:bootInkFlecks, star:starInkFlecks,
};

export const BADGE_ARTWORK = {
  blank: blankSvg,
  lantern: lanternSvg,
  tools: toolsSvg,
  rope: ropeSvg,
  bird: birdSvg,
  axe: axeSvg,
  boot: bootSvg,
  star: starSvg,
};

export const BADGE_OPTIONS = [
  { id: 'lantern', label: 'Lantern' },
  { id: 'tools', label: 'Trail tools' },
  { id: 'rope', label: 'Coiled rope' },
  { id: 'bird', label: 'Bird' },
  { id: 'axe', label: 'Axe' },
  { id: 'boot', label: 'Hiking boot' },
  { id: 'star', label: 'Trail star' },
];

export const BADGE_OPTION_ROWS = [
  ['lantern', 'tools', 'rope', 'bird'],
  ['axe', 'boot', 'star'],
];

export const BADGE_BASE_GREEN = '#274c39';

/** Each Illustrator design has its own slightly offset outer shell.
 * The earlier renderer used blank.svg's outer path for EVERY design, causing
 * the paper fill and grain to misalign by a few SVG units on certain badges.
 * Find the actual outer frame path for each asset; the Star design has its
 * decorative star paths before its border, so selecting the first path fails.
 */
const DEFAULT_OUTER_HEX_PATH = BADGE_ARTWORK.blank.match(/<path[^>]*\bd="([^"]+)"/)?.[1] || '';
const OUTER_HEX_PATHS = Object.fromEntries(Object.entries(BADGE_ARTWORK).map(([id, artwork]) => {
  const paths = [...artwork.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map(match => match[1]);
  const outer = paths.find(path => /^M(?:315\.39|318\.28),/.test(path)) || DEFAULT_OUTER_HEX_PATH;
  return [id, outer];
}));

/**
 * Generate a colorized badge without modifying its original Illustrator SVG.
 * All foreground strokes and filled artwork use iconColor; original white
 * knockout shapes use the chosen background color instead.
 * Only a safe #RRGGBB value is accepted for either color.
 */
export function badgeArtworkSrc(design = 'blank', iconColor = BADGE_BASE_GREEN, backgroundColor = '#ffffff', options = {}) {
  const artwork = BADGE_ARTWORK[design] ?? BADGE_ARTWORK.blank;
  const outerHexPath = OUTER_HEX_PATHS[design] ?? DEFAULT_OUTER_HEX_PATH;
  const sanitize = (value, fallback) => /^#[a-fA-F0-9]{6}$/.test(value || '') ? value : fallback;
  const foreground = sanitize(iconColor, BADGE_BASE_GREEN);
  const background = sanitize(backgroundColor, '#ffffff');
  // The bitmap provides ONLY opacity. The foreground SVG fill determines ink
  // color; in inverse mode callers pass paper as foreground, so texture flips
  // from dark to light without keeping colored raster variants.
  const strength = Math.max(0, Math.min(0.8, Number(options.textureStrength ?? 0.68)));
  const textureId = 'further-badge-print';
  const printed = options.textureEnabled !== false;
  const inkFlecks = BADGE_INK_FLECKS[design] ?? BADGE_INK_FLECKS.blank;
  // Derived ink-fleck masks are transparent PNGs formed by intersecting the
  // texture alpha with each Illustrator icon + border. They never hardcode
  // colors, so normal and inverse palettes both work automatically.
  // Both effects follow the same foreground/background colors in inverse mode.
  const textureDefs = printed ? `
    <defs>
      <clipPath id="${textureId}-clip"><path d="${outerHexPath}"/></clipPath>
      <mask id="${textureId}-ink-flecks" maskUnits="userSpaceOnUse"
        maskContentUnits="userSpaceOnUse" mask-type="alpha"
        x="0" y="0" width="400.37" height="372.27">
        <image href="${inkFlecks}" x="0" y="0" width="400.37" height="372.27"
          preserveAspectRatio="none"/>
      </mask>
      <mask id="${textureId}-speckles" maskUnits="userSpaceOnUse"
        maskContentUnits="userSpaceOnUse" mask-type="alpha"
        x="0" y="0" width="400.37" height="372.27">
        <image href="${badgeDistressUrl}" x="-42" y="-39" width="484" height="450"
          preserveAspectRatio="xMidYMid slice" />
      </mask>
    </defs>` : '';
  const textureLayer = printed ? `
    <g clip-path="url(#${textureId}-clip)">
      <rect x="0" y="0" width="400.37" height="372.27" fill="${foreground}"
        opacity="${strength}" mask="url(#${textureId}-speckles)" />
    </g>` : '';
  const backgroundPath = `<path d="${outerHexPath}" fill="${background}" stroke="none"/>`;
  // The original vector remains sharp. A precomposed transparent alpha mask
  // contains only texture flecks overlapping the original icon and outline.
  // Painting those flecks in the current background color removes small ink
  // patches from BOTH the icon and border, including in inverse mode.
  const iconWearLayer = printed ? `<rect x="0" y="0" width="400.37" height="372.27"
    fill="${background}" opacity="0.75" mask="url(#${textureId}-ink-flecks)"/>` : '';
  const withBackground = artwork.replace(/(<svg\b[^>]*>)/, `$1${textureDefs}${backgroundPath}${textureLayer}<g>`)
    .replace(/<\/svg>\s*$/, `</g>${iconWearLayer}</svg>`);
  const recolored = withBackground
    .replace(/#174d38|#154c37/gi, foreground)
    .replace(/#fff(?:fff)?\b/gi, background);
  // Crop only the display viewport; never alter the Illustrator geometry.
  // The carousel uses aligned outer-shell anchors while all other badge
  // placements keep the original crop, preserving their established look.
  // Keep the earlier crop for all non-carousel badge placements.
  const standardCropSvg = recolored.replace(/viewBox="0 0 400\.37 372\.27"/, 'viewBox="70 47 260 287"');
  const finalSvg = !options.tightCrop ? recolored
    : options.alignOuter
      ? standardCropSvg.replace('viewBox="70 47 260 287"', `viewBox="${alignedBadgeViewBox(outerHexPath)}"`)
      : standardCropSvg;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(finalSvg)}`;
}
