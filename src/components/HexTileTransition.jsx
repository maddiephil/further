import React, { useEffect, useState } from 'react';
import { createHexTileLayout, HEX_GREEN, HEX_ORANGE } from '../lib/hex-tile-layout.js';
import { roundedHexagonPath } from '../lib/rounded-hexagon.js';
import '../styles/hex-tile-transition.css';

// A full-bleed flat-to-flat hex tile. Previous versions used an inset symbol
// inside each cell, unintentionally leaving a visible gap between all tiles.
// The background now fills the *entire* lattice cell; the two engraved dark
// green outlines sit just inside the edge, like the home/badge illustrations.
const CENTER_Y = 100 / Math.sqrt(3);
// A sharp, underlying tessellation fill closes the tiny gaps created where
// three rounded corners meet. The visible border remains rounded above it.
const FULL_TILE = roundedHexagonPath(50, CENTER_Y, CENTER_Y, 0);
const OUTER = roundedHexagonPath(50, CENTER_Y, CENTER_Y, .105);
const BORDER = roundedHexagonPath(50, CENTER_Y, CENTER_Y - 2.6, .105);
const INNER = roundedHexagonPath(50, CENTER_Y, CENTER_Y - 7.6, .105);

export default function HexTileTransition() {
  const [layout, setLayout] = useState(() => createHexTileLayout(
    typeof window === 'undefined' ? 390 : window.innerWidth,
    typeof window === 'undefined' ? 844 : window.innerHeight,
  ));

  useEffect(() => {
    const update = () => setLayout(createHexTileLayout(window.innerWidth, window.innerHeight));
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return (
    <div className="further-hex-transition" aria-hidden="true">
      {layout.tiles.map(tile => {
        const patternId = `further-stamp-${tile.row}-${tile.col}`;
        const color = tile.orange ? HEX_ORANGE : HEX_GREEN;
        return <div key={tile.key} className="further-hex-transition__tile"
          style={{ left: tile.x, top: tile.y, width: layout.tileWidth, height: layout.tileHeight,
            '--hex-delay': `${tile.delay}ms` }}>
          <svg viewBox={`0 0 100 ${CENTER_Y * 2}`} preserveAspectRatio="none" focusable="false" aria-hidden="true">
            <defs>
              <mask id={patternId} maskContentUnits="userSpaceOnUse" style={{ maskType: 'alpha' }}>
                <image href="/textures/hex-stamp-mask.png" x="0" y="0" width="100" height={CENTER_Y * 2}
                  preserveAspectRatio="xMidYMid slice" />
              </mask>
            </defs>
            <path d={FULL_TILE} fill={color} />
            <path d={OUTER} fill={color} />
            <path d={BORDER} fill="none" stroke="#274c39" strokeWidth="2.7" strokeLinejoin="round" />
            <path d={INNER} fill="none" stroke="#274c39" strokeWidth="2.4" strokeLinejoin="round" />
            {/* The user's printable ink distress remains dynamic on both colors. */}
            <path d={INNER} fill="#274c39" opacity=".42" mask={`url(#${patternId})`} />
          </svg>
        </div>;
      })}
    </div>
  );
}
