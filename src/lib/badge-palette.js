/** A pair of independent color choices, swapped (not replaced) in inverse mode. */
export const BADGE_INK_COLORS = Object.freeze(['#274c39', '#de5935', '#145c87', '#6e3086']);
export const BADGE_PAPER_COLORS = Object.freeze(['#d6de50', '#fee268', '#6ec6f0', '#dcb7d3']);
export const DEFAULT_BADGE_INK = BADGE_INK_COLORS[0];
export const DEFAULT_BADGE_PAPER = BADGE_PAPER_COLORS[0];

export function resolveBadgeColors(medicine = {}) {
  const ink = medicine.badgeColor || DEFAULT_BADGE_INK;
  const paper = medicine.badgeBackgroundColor || DEFAULT_BADGE_PAPER;
  return medicine.badgeInverse
    ? { foreground: paper, background: ink, ink, paper }
    : { foreground: ink, background: paper, ink, paper };
}

function luminance(hex) {
  const channels = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const linear = channels.map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}
export function badgeContrastRatio(first, second) {
  if (!/^#[0-9a-f]{6}$/i.test(first || '') || !/^#[0-9a-f]{6}$/i.test(second || '')) return 0;
  const a = luminance(first), b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
