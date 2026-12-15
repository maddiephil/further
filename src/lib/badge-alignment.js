/** Normalize the viewBox of SVG badge artwork to one fixed visual center.
 * The outer frame's opening path coordinate is exported at slightly different
 * positions across designs; a viewBox shift aligns the entire original badge,
 * including background fill and texture, without touching its geometry. */
export function alignedBadgeViewBox(outerHexPath) {
  const original = '70 47 260 287';
  const anchor = /^M\s*([0-9.]+)[, ]+([0-9.]+)/.exec(outerHexPath || '');
  if (!anchor) return original;
  const x = 70 + Number(anchor[1]) - 315.39;
  const y = 47 + Number(anchor[2]) - 246.44;
  const round = value => String(Math.round(value * 100) / 100);
  return `${round(x)} ${round(y)} 260 287`;
}
