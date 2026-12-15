/**
 * Further page-transition honeycomb.
 *
 * Point-up hexagons occupy a mathematically flush triangular lattice: there is
 * no CSS grid gap, and alternating rows are offset by half a tile width.
 * Tile dimensions are calibrated against the large hexagon on Further's Home
 * screen, rather than the much smaller v45 decorative pattern.
 *
 * The orange cells are ONE contiguous path. Optional short side branches are
 * allowed only next to the path. The reveal order starts with two adjoining
 * orange tiles together and then grows the connected path; this prevents even
 * intermediate animation frames from showing orphaned orange cells.
 */
export const HEX_ORANGE = '#f04d24';
export const HEX_GREEN = '#d4de2a';
export const TILE_REVEAL_WINDOW_MS = 470;

export function createHexTileLayout(width, height, seed = Math.floor(Math.random() * 0x7fffffff)) {
  const viewportWidth = Math.max(200, Number(width) || 390);
  const viewportHeight = Math.max(300, Number(height) || 844);

  // Home's route-hex sticker is about half the mobile artwork width. Scale to
  // that visual size, capped on wide layouts so the tiles remain recognizable.
  const tileWidth = Math.max(152, Math.min(216, viewportWidth * .52));
  const radius = tileWidth / Math.sqrt(3); // true circumradius of point-up hex
  const tileHeight = 2 * radius;
  const stepX = tileWidth;               // no gutters between adjacent sides
  const stepY = radius * 1.5;            // rows also share their diagonal sides
  const columns = Math.ceil((viewportWidth + 2.5 * tileWidth) / stepX) + 1;
  const rows = Math.ceil((viewportHeight + 3 * radius) / stepY) + 1;

  let randomState = (Number(seed) >>> 0) || 0x6d2b79f5;
  const random = () => {
    randomState ^= randomState << 13;
    randomState ^= randomState >>> 17;
    randomState ^= randomState << 5;
    return (randomState >>> 0) / 4294967296;
  };

  // The path stays near the visible board center. Our visible clip includes
  // partial tiles at both edges; keeping orange in the interior avoids
  // apparently detached orange fragments caused by clipping offscreen bends.
  const maxPathColumn = Math.max(2, Math.min(columns - 2,
    Math.floor((viewportWidth + tileWidth * .36) / stepX)));
  let column = Math.max(1, Math.min(maxPathColumn,
    Math.floor(1 + random() * maxPathColumn)));
  const orange = new Set();
  const mainPath = [];
  const sideBranches = [];

  for (let row = 0; row < rows; row += 1) {
    if (row > 0) {
      // Alternating rows shift to the right. These are precisely the two
      // lower neighbours sharing a whole hexagon edge with the current tile.
      const choices = (row - 1) % 2 === 0
        ? [column - 1, column]
        : [column, column + 1];
      const valid = choices.filter(c => c >= 1 && c <= maxPathColumn);
      column = valid[Math.floor(random() * valid.length)];
    }
    const key = `${row}:${column}`;
    orange.add(key);
    mainPath.push(key);

    // Small random side branches give different path lengths each run without
    // ever introducing a disconnected orange island or overwhelming green.
    if (random() < .18) {
      const extra = column + (random() < .5 ? -1 : 1);
      if (extra >= 0 && extra < columns) {
        const branchKey = `${row}:${extra}`;
        orange.add(branchKey);
        sideBranches.push(branchKey);
      }
    }
  }

  const tiles = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      const x = -tileWidth * .75 + col * stepX + (row % 2) * stepX / 2;
      const y = -radius + row * stepY;
      if (x > viewportWidth + tileWidth || y > viewportHeight + tileHeight) continue;
      tiles.push({ key: `${row}:${col}`, row, col, x, y, orange: orange.has(`${row}:${col}`) });
    }
  }

  // On ultra-narrow screens even one extra branch can overwhelm the visible
  // board. Prefer the single continuous route and guarantee green stays the
  // majority at all supported viewport sizes.
  let visibleOrangeCount = tiles.filter(tile => tile.orange).length;
  for (let i = sideBranches.length - 1; i >= 0 && visibleOrangeCount >= tiles.length / 2; i -= 1) {
    const branchTile = tiles.find(tile => tile.key === sideBranches[i]);
    if (branchTile?.orange && !mainPath.includes(branchTile.key)) {
      branchTile.orange = false;
      orange.delete(branchTile.key);
      visibleOrangeCount -= 1;
    }
  }

  const byKey = new Map(tiles.map(tile => [tile.key, tile]));
  const greenTiles = tiles.filter(tile => !tile.orange);
  const orangeInOrder = [...mainPath, ...sideBranches]
    .filter((key, index, keys) => keys.indexOf(key) === index)
    .map(key => byKey.get(key))
    .filter(Boolean);

  // Group the first two connected orange tiles into one appearance beat; all
  // subsequent orange tiles appear only after they have a visible neighbour.
  const orangeGroups = orangeInOrder.length >= 2
    ? [[orangeInOrder[0], orangeInOrder[1]], ...orangeInOrder.slice(2).map(tile => [tile])]
    : orangeInOrder.map(tile => [tile]);
  const revealGroups = [];
  let greenIndex = 0;
  for (let i = 0; i < orangeGroups.length; i += 1) {
    const greenTarget = Math.floor((i + 1) * greenTiles.length / (orangeGroups.length + 1));
    while (greenIndex < greenTarget) revealGroups.push([greenTiles[greenIndex++]]);
    revealGroups.push(orangeGroups[i]);
  }
  while (greenIndex < greenTiles.length) revealGroups.push([greenTiles[greenIndex++]]);

  const delayByKey = new Map();
  const lastGroup = Math.max(1, revealGroups.length - 1);
  revealGroups.forEach((group, index) => {
    const delay = Math.round(index / lastGroup * TILE_REVEAL_WINDOW_MS);
    group.forEach(tile => delayByKey.set(tile.key, delay));
  });

  return {
    radius, tileWidth, tileHeight, stepX, stepY,
    width: viewportWidth, height: viewportHeight, rows, columns,
    tiles: tiles.map(tile => ({ ...tile, delay: delayByKey.get(tile.key) ?? 0 })),
  };
}

export function orangeTilesConnected(tiles) {
  const orange = new Map(tiles.filter(tile => tile.orange).map(tile => [tile.key, tile]));
  if (!orange.size) return false;
  const [first] = orange.values();
  const visited = new Set([first.key]);
  const queue = [first];
  while (queue.length) {
    const tile = queue.shift();
    const r = tile.row;
    const c = tile.col;
    const neighbors = [
      `${r}:${c-1}`, `${r}:${c+1}`,
      ...(r % 2 === 0
        ? [`${r-1}:${c-1}`, `${r-1}:${c}`, `${r+1}:${c-1}`, `${r+1}:${c}`]
        : [`${r-1}:${c}`, `${r-1}:${c+1}`, `${r+1}:${c}`, `${r+1}:${c+1}`]),
    ];
    for (const key of neighbors) {
      if (!visited.has(key) && orange.has(key)) {
        visited.add(key);
        queue.push(orange.get(key));
      }
    }
  }
  return visited.size === orange.size;
}
