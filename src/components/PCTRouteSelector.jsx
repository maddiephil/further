/**
 * Further — PCT start/end route editor.
 *
 * The accessible dropdowns are the only editing controls; map pins are descriptive.
 * The map is not draggable. The map's trail-mile-to-path geometry is illustrative:
 * markers snap to audited access-mile entries, not georeferenced locations.
 */
import React, { useMemo } from 'react';
import routePoints from '../data/pct-route-points.json';
import { PCT_TRAIL_D } from '../data/pct-trail-path.js';
import { roundedHexagonPath } from '../lib/rounded-hexagon.js';
import '../styles/pct-route-selector.css';

const MAP_WIDTH = 1887.13;
const MAP_HEIGHT = 2236.12;
const TOTAL_MILES = 2650;
// A blue ocean canvas with a contained west-coast map strip. The land
// artwork and draggable S/E markers share the original SVG coordinates.
// Never resize a trail path independently of its markers.
const MAP_CROP = { x: -390, y: 0, width: 1580, height: MAP_HEIGHT };
// The user-supplied land, trail and detail layers share MAP_WIDTH/MAP_HEIGHT.
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function resolveTown(id, label, fallback) {
  return routePoints.find((point) => point.id === id)
    || routePoints.find((point) => (label || '').toLowerCase().includes(point.name.toLowerCase()))
    || fallback;
}

export default function PCTRouteSelector({ trip, setTrip }) {

  const path = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const element = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    element.setAttribute('d', PCT_TRAIL_D);
    return element;
  }, []);

  const start = resolveTown(trip.startTownId, trip.from, routePoints[0]);
  const end = resolveTown(trip.endTownId, trip.to, routePoints[routePoints.length - 1]);

  function pointAt(mile) {
    if (!path) return { x: MAP_WIDTH / 2, y: MAP_HEIGHT / 2 };
    const point = path.getPointAtLength(path.getTotalLength() * clamp(mile / TOTAL_MILES, 0, 1));
    return { x: point.x, y: point.y };
  }

  function updateTown(kind, point) {
    if (!point) return;
    // The chosen route must run forward; prevent two handles collapsing or crossing.
    if (kind === 'start' && point.mile >= end.mile) return;
    if (kind === 'end' && point.mile <= start.mile) return;

    setTrip((previous) => {
      const idField = kind === 'start' ? 'startTownId' : 'endTownId';
      const labelField = kind === 'start' ? 'from' : 'to';
      if (previous[idField] === point.id && previous[labelField] === `${point.name}, ${point.state}`) return previous;
      return {
        ...previous,
        [idField]: point.id,
        [labelField]: `${point.name}, ${point.state}`,
        startPoint: null,
        endPoint: null,
      };
    });
  }

  return (
    <section className="pct-route-selector" aria-label="Pacific Crest Trail route selection">
      <div className="pct-route-summary" aria-live="polite">
        <strong>{start.name} → {end.name}</strong>
      </div>
      <div className="pct-route-selector__fields-before-map">
      <div className="pct-route-fields">
        <label htmlFor="pct-route-start">
          Start point
          <select id="pct-route-start" value={start.id}
            onChange={event => updateTown('start', routePoints.find(point => point.id === event.target.value))}>
            {routePoints.map(point => (
              <option key={point.id} value={point.id} disabled={point.mile >= end.mile}>
                {point.name}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor="pct-route-end">
          End point
          <select id="pct-route-end" value={end.id}
            onChange={event => updateTown('end', routePoints.find(point => point.id === event.target.value))}>
            {routePoints.map(point => (
              <option key={point.id} value={point.id} disabled={point.mile <= start.mile}>
                {point.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="pct-route-map-stage">
        <div className="pct-route-map">
          <div className="pct-route-map__canvas">
            <svg className="pct-route-map__artwork" viewBox={`${MAP_CROP.x} ${MAP_CROP.y} ${MAP_CROP.width} ${MAP_CROP.height}`}
              preserveAspectRatio="xMidYMid meet" role="img"
              aria-label={`Pacific Crest Trail route map: start at ${start.name}, mile ${start.mile}; end at ${end.name}, mile ${end.mile}`}>
              <image href="/pct-map-v45.svg" x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT}
                preserveAspectRatio="none" pointerEvents="none" />
              {/* Markers are within the same SVG as the land image, so neither a
                  separate painted layer nor a responsive resize can hide it. */}
              {[{kind:'start',point:start,letter:'S',color:'#274c39'}, {kind:'end',point:end,letter:'E',color:'#de5935'}]
                .map(({kind,point,letter,color}) => {
                  const {x,y} = pointAt(point.mile);
                  const markerY = clamp(y, 90, MAP_HEIGHT - 90);
                  const labelY = markerY;
                  const labelX = MAP_CROP.x + 32;
                  return <g key={kind} className={`pct-route-map__marker pct-route-map__marker--${kind}`}>
                    <line x1={labelX + 365} y1={labelY} x2={x - 56} y2={markerY}
                      stroke="#fff" strokeWidth="4" strokeDasharray="10 8" aria-hidden="true" />
                    <rect x={labelX} y={labelY - 49} width="365" height="98" rx="18"
                      fill="#086887" stroke="white" strokeWidth="4"/>
                    <text x={labelX + 182.5} y={labelY + 21} textAnchor="middle" fill="white"
                      fontSize="64" fontWeight="800">mile {Number(point.mile).toFixed(1).replace(/\.0$/, '')}</text>
                    <path d={roundedHexagonPath(x, markerY, 58, .18)} fill={color} stroke="white" strokeWidth="3" />
                    <text x={x} y={markerY + 18} textAnchor="middle" fill="white"
                      fontSize="51" fontWeight="800">{letter}</text>
                  </g>;
                })}
            </svg>
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}
