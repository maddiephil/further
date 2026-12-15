export const BADGE_COLORS = ['#274c39', '#de5935', '#145c87', '#6e3086'];

export const BADGE_DEFAULTS = {
  badgeColor: '#274c39',
  badgeBackgroundColor: '#d6de50',
  badgeInverse: false,
  badgeTexture: true,
  badgeStyle: 'outline',
  badgePoints: 6,
  badgePointLength: 80,
  badgeInnerCurve: 0,
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function polarToCartesian(cx, cy, radius, angle) {
  return {
    x: cx + Math.cos(angle) * radius,
    y: cy + Math.sin(angle) * radius,
  };
}

function distance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function angleBetween(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

function pointOnLine(start, end, distanceFromStart) {
  const total = distance(start, end) || 1;
  const ratio = distanceFromStart / total;
  return {
    x: start.x + (end.x - start.x) * ratio,
    y: start.y + (end.y - start.y) * ratio,
  };
}

function regularPolygonPoints(sides, radius, cx = 50, cy = 50, rotation = -Math.PI / 2) {
  return Array.from({ length: sides }, (_, index) => {
    const angle = rotation + (Math.PI * 2 * index) / sides;
    return polarToCartesian(cx, cy, radius, angle);
  });
}

export function roundedPolygonPath(points, radius = 5) {
  if (!points?.length) return '';
  if (radius <= 0) {
    return `M ${points[0].x} ${points[0].y} ` + points.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ') + ' Z';
  }

  const count = points.length;
  const segments = [];

  for (let i = 0; i < count; i += 1) {
    const previous = points[(i - 1 + count) % count];
    const current = points[i];
    const next = points[(i + 1) % count];

    const prevLength = distance(current, previous);
    const nextLength = distance(current, next);
    const limitedRadius = Math.min(radius, prevLength / 2, nextLength / 2);

    const start = pointOnLine(current, previous, limitedRadius);
    const end = pointOnLine(current, next, limitedRadius);

    segments.push({ start, corner: current, end });
  }

  let path = `M ${segments[0].end.x.toFixed(2)} ${segments[0].end.y.toFixed(2)}`;
  for (let i = 1; i <= count; i += 1) {
    const segment = segments[i % count];
    path += ` L ${segment.start.x.toFixed(2)} ${segment.start.y.toFixed(2)}`;
    path += ` Q ${segment.corner.x.toFixed(2)} ${segment.corner.y.toFixed(2)} ${segment.end.x.toFixed(2)} ${segment.end.y.toFixed(2)}`;
  }
  return `${path} Z`;
}

function starVertices({ points = 6, pointLength = 58, outerRadius = 38, cx = 50, cy = 50 }) {
  const spokeCount = clamp(Number(points) || 6, 3, 16);
  const lengthSetting = clamp(Number(pointLength) || 58, 20, 85);
  const innerRadius = outerRadius * (1 - lengthSetting / 100);
  const vertices = [];
  const startAngle = -Math.PI / 2;

  for (let i = 0; i < spokeCount * 2; i += 1) {
    const isOuter = i % 2 === 0;
    const angle = startAngle + (Math.PI * i) / spokeCount;
    const radius = isOuter ? outerRadius : innerRadius;
    vertices.push(polarToCartesian(cx, cy, radius, angle));
  }

  return vertices;
}

function linePath(points) {
  return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)} ` + points.slice(1).map((point) => `L ${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(' ') + ' Z';
}

/**
 * Keep the outside star tips sharp while rounding only the inner valleys.
 * This is more consistent with Illustrator-style inner-corner controls.
 * The 0 setting produces perfectly straight star edges.
 */
function starWithCurvedValleys(vertices, innerCurve = 44) {
  const depth = clamp(Number(innerCurve), 0, 100) / 250;
  const count = vertices.length / 2;
  let path = `M ${vertices[0].x.toFixed(2)} ${vertices[0].y.toFixed(2)}`;

  for (let i = 0; i < count; i += 1) {
    const tip = vertices[2 * i];
    const valley = vertices[2 * i + 1];
    const nextTip = vertices[(2 * i + 2) % vertices.length];

    if (depth === 0) {
      path += ` L ${valley.x.toFixed(2)} ${valley.y.toFixed(2)}`;
    } else {
      const entry = pointOnLine(valley, tip, depth * distance(valley, tip));
      const exit = pointOnLine(valley, nextTip, depth * distance(valley, nextTip));
      path += ` L ${entry.x.toFixed(2)} ${entry.y.toFixed(2)}`;
      path += ` Q ${valley.x.toFixed(2)} ${valley.y.toFixed(2)} ${exit.x.toFixed(2)} ${exit.y.toFixed(2)}`;
    }

    path += ` L ${nextTip.x.toFixed(2)} ${nextTip.y.toFixed(2)}`;
  }

  return `${path} Z`;
}

function safeNumber(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function buildBadgeGeometry(medicine = {}) {
  const color = medicine.badgeColor || BADGE_DEFAULTS.badgeColor;
  const style = medicine.badgeStyle || BADGE_DEFAULTS.badgeStyle;
  const points = clamp(safeNumber(medicine.badgePoints, BADGE_DEFAULTS.badgePoints), 3, 16);
  const pointLength = clamp(safeNumber(medicine.badgePointLength, BADGE_DEFAULTS.badgePointLength), 20, 85);
  const innerCurve = clamp(safeNumber(medicine.badgeInnerCurve, BADGE_DEFAULTS.badgeInnerCurve), 0, 100);
  const hexagon = regularPolygonPoints(6, 44, 50, 50, -Math.PI / 6);
  const hexPath = roundedPolygonPath(hexagon, 5.8);
  const starPath = starWithCurvedValleys(starVertices({ points, pointLength }), innerCurve);

  return {
    color,
    style,
    points,
    pointLength,
    innerCurve,
    hexPath,
    starPath,
  };
}
