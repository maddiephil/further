/** Six-sided, rounded-corner symbol for trail and pharmacy markers.
 * Corners are rounded by a quadratic curve; only appearance changes. */
export function roundedHexagonPath(cx, cy, radius, rounding = 0.15) {
  const vertices = Array.from({ length: 6 }, (_, index) => {
    const angle = (index * 60 - 90) * Math.PI / 180;
    return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
  });
  const ratio = Math.max(0, Math.min(rounding, 0.35));
  const near = (a, b) => ({ x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio });
  const point = p => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  return vertices.map((vertex, index) => {
    const previous = vertices[(index + 5) % 6];
    const next = vertices[(index + 1) % 6];
    return `${index === 0 ? 'M' : 'L'} ${point(near(vertex, previous))} Q ${point(vertex)} ${point(near(vertex, next))}`;
  }).join(' ') + ' Z';
}
