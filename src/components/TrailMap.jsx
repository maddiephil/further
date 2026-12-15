/**
 * Further — interactive PCT map
 *
 * Two places use this component:
 *   - Your Trip, step 2: start / finish / campsite editing
 *   - Access Planning: pharmacy candidates and existing campsite pins
 *
 * Mapbox draws the basemap. PCTA's public simplified centerline draws the
 * green trail. Neither map clicks nor user-created pins verify trail access.
 */
import React, { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import '../styles/mapbox-integration.css';
import { MapPinned, Move, Plus } from 'lucide-react';

// This PCTA public ArcGIS layer is the simplified PCT line. Its GeoJSON is
// loaded separately from Mapbox and may be unavailable when offline.
const PCTA_GEOJSON =
  'https://services6.arcgis.com/HvbabY0grzgZwGW1/ArcGIS/rest/services/Pacific_Crest_Trail_Center_Line_/FeatureServer/8/query?where=1%3D1&outFields=FID&outSR=4326&f=geojson';

const FOCUS = {
  all: { center: [-120, 40.4], zoom: 4.4 },
  south: { center: [-116.8, 33.7], zoom: 7.4 },
  sierra: { center: [-119.45, 37.35], zoom: 7.6 },
  oregon: { center: [-122.2, 43.65], zoom: 7.3 },
  washington: { center: [-121.0, 47.1], zoom: 7.1 },
};

function isPoint(point) {
  return point && point.latitude !== null && point.latitude !== undefined
    && point.longitude !== null && point.longitude !== undefined
    && Number.isFinite(Number(point.latitude))
    && Number.isFinite(Number(point.longitude))
    && Math.abs(Number(point.latitude)) <= 90
    && Math.abs(Number(point.longitude)) <= 180;
}

function createPin(className, label, glyph) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = glyph;
  button.title = label;
  button.setAttribute('aria-label', label);
  // Clicking an existing pin should not place another pin underneath it.
  button.addEventListener('click', (event) => event.stopPropagation());
  return button;
}

export default function TrailMap({
  pharmacies = [],
  campsites = [],
  selectedPharmacyId = null,
  plannedIds = [],
  onSelectPharmacy,
  onAddCampsite,
  onMoveCampsite,
  // For backward compatibility with Access Planning's older API:
  pinMode = false,
  // New mobile Travel step API:
  interactionMode = null, // 'start' | 'end' | 'campsite' | null
  startPoint = null,
  endPoint = null,
  onChooseEndpoint,
  onMoveEndpoint,
  focus = 'south',
}) {
  const token = import.meta.env.VITE_MAPBOX_PUBLIC_TOKEN?.trim();
  const validToken = Boolean(token?.startsWith('pk.') && !token.includes('your_public_mapbox_token'));
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const handlersRef = useRef({});
  const [trailStatus, setTrailStatus] = useState('loading');
  const [mapError, setMapError] = useState('');

  // Mapbox callbacks outlive individual React renders. Read the newest props
  // from this ref, rather than capturing an old interaction mode on mount.
  handlersRef.current = {
    interactionMode: interactionMode || (pinMode ? 'campsite' : null),
    onChooseEndpoint,
    onAddCampsite,
    onMoveCampsite,
    onMoveEndpoint,
    onSelectPharmacy,
  };
  const activeMode = handlersRef.current.interactionMode;

  useEffect(() => {
    if (!validToken || !containerRef.current) return undefined;

    let instance;
    let observer;
    const abortController = new AbortController();
    let mounted = true;

    try {
      instance = new mapboxgl.Map({
        accessToken: token,
        container: containerRef.current,
        style: 'mapbox://styles/mapbox/outdoors-v12',
        center: FOCUS[focus]?.center || FOCUS.south.center,
        zoom: FOCUS[focus]?.zoom || FOCUS.south.zoom,
        attributionControl: true,
      });
      mapRef.current = instance;
      instance.addControl(new mapboxgl.NavigationControl({ showCompass: true }), 'top-right');

      // On small screens, CSS layout shifts can occur after the map mounts.
      // ResizeObserver keeps the map canvas aligned with its actual container.
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(() => instance.resize());
        observer.observe(containerRef.current);
      }

      instance.on('error', (event) => {
        const status = event?.error?.status;
        if (mounted && (status === 401 || status === 403)) {
          setMapError('Mapbox rejected this token. Check your public token and allowed URLs.');
        }
      });

      instance.on('click', (event) => {
        const current = handlersRef.current;
        const coordinates = {
          latitude: event.lngLat.lat,
          longitude: event.lngLat.lng,
        };
        if (current.interactionMode === 'campsite') {
          current.onAddCampsite?.(coordinates);
        } else if (current.interactionMode === 'start' || current.interactionMode === 'end') {
          current.onChooseEndpoint?.(current.interactionMode, coordinates);
        }
      });

      instance.on('load', async () => {
        try {
          const response = await fetch(PCTA_GEOJSON, { signal: abortController.signal });
          if (!response.ok) throw new Error(`Trail request returned ${response.status}`);
          const trail = await response.json();
          if (trail.type !== 'FeatureCollection' || !Array.isArray(trail.features) || !trail.features.length) {
            throw new Error('PCT source returned no GeoJSON features');
          }
          if (!mounted || !instance?.isStyleLoaded()) return;

          instance.addSource('pct-centerline', { type: 'geojson', data: trail });
          instance.addLayer({
            id: 'pct-halo', type: 'line', source: 'pct-centerline',
            paint: { 'line-color': '#fffdf1', 'line-width': 6, 'line-opacity': 0.92 },
          });
          instance.addLayer({
            id: 'pct-route', type: 'line', source: 'pct-centerline',
            paint: { 'line-color': '#155c36', 'line-width': 3.3, 'line-opacity': 0.98 },
          });
          setTrailStatus('ready');
        } catch (error) {
          if (mounted && error.name !== 'AbortError') {
            console.warn('PCT centerline could not load:', error);
            setTrailStatus('unavailable');
          }
        }
      });
    } catch (error) {
      console.error('Mapbox could not initialize:', error);
      setMapError('Map could not start. Check WebGL support and the browser console.');
    }

    return () => {
      mounted = false;
      abortController.abort();
      observer?.disconnect();
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      instance?.remove();
      mapRef.current = null;
    };
    // Mount a new map only when the token changes, not when props change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, validToken]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({ ...(FOCUS[focus] || FOCUS.south), essential: true, duration: 850 });
  }, [focus]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;

    markersRef.current.forEach((marker) => marker.remove());
    const markers = [];

    pharmacies.forEach((pharmacy) => {
      if (!isPoint(pharmacy)) return;
      const kind = pharmacy.accessType || 'pharmacy';
      const glyph = kind === 'post_office' ? '✉' : kind === 'mail_host' ? '⌂' : '+';
      const prefix = pharmacy.mapLocationPrecision ? 'Approximate access-area marker' : 'Pharmacy';
      const element = createPin(
        `map-pin map-pin--pharmacy map-pin--access-${kind} ${selectedPharmacyId === pharmacy.id ? 'is-selected' : ''} ${plannedIds.includes(pharmacy.id) ? 'is-planned' : ''}`,
        `${prefix}: ${pharmacy.name}`,
        glyph,
      );
      element.addEventListener('click', () => handlersRef.current.onSelectPharmacy?.(pharmacy.id));
      markers.push(new mapboxgl.Marker({ element, anchor: 'center' })
        .setLngLat([pharmacy.longitude, pharmacy.latitude]).addTo(map));
    });

    // Endpoint pins are user-placed map markers, NOT verified access points.
    [['start', startPoint], ['end', endPoint]].forEach(([kind, point]) => {
      if (!isPoint(point)) return;
      const element = createPin(
        `map-pin map-pin--endpoint map-pin--${kind}`,
        `${kind === 'start' ? 'Starting' : 'Finishing'} point — drag to adjust`,
        kind === 'start' ? 'S' : 'E',
      );
      const marker = new mapboxgl.Marker({ element, anchor: 'center', draggable: Boolean(onMoveEndpoint) })
        .setLngLat([point.longitude, point.latitude]).addTo(map);
      marker.on('dragend', () => {
        const position = marker.getLngLat();
        handlersRef.current.onMoveEndpoint?.(kind, {
          latitude: position.lat,
          longitude: position.lng,
        });
      });
      markers.push(marker);
    });

    campsites.forEach((camp) => {
      if (!isPoint(camp)) return;
      const element = createPin('map-pin map-pin--camp', `${camp.name} — drag to adjust`, '⌂');
      const marker = new mapboxgl.Marker({ element, anchor: 'center', draggable: true })
        .setLngLat([camp.longitude, camp.latitude]).addTo(map);
      marker.on('dragend', () => {
        const position = marker.getLngLat();
        handlersRef.current.onMoveCampsite?.(camp.id, {
          latitude: position.lat,
          longitude: position.lng,
        });
      });
      markers.push(marker);
    });

    markersRef.current = markers;
    return () => {
      markers.forEach((marker) => marker.remove());
      if (markersRef.current === markers) markersRef.current = [];
    };
  }, [pharmacies, campsites, selectedPharmacyId, plannedIds, startPoint, endPoint, onMoveEndpoint]);

  // The selected audit area is a town-level geocode. Move the map toward it
  // only after a valid coordinate is available; don't claim an exact facility.
  useEffect(() => {
    const map = mapRef.current;
    const selected = pharmacies.find((item) => item.id === selectedPharmacyId);
    if (!map || !isPoint(selected)) return;
    map.easeTo({ center: [Number(selected.longitude), Number(selected.latitude)], zoom: 10, duration: 450 });
  }, [selectedPharmacyId, pharmacies]);

  if (!validToken) {
    return (
      <div className="map-placeholder">
        <div className="placeholder-orbit"><MapPinned size={45} strokeWidth={1.4} /></div>
        <h3>Connect your trail map</h3>
        <p>
          Get a public Mapbox token (starting with <code>pk.</code>) and add it to
          <code> VITE_MAPBOX_PUBLIC_TOKEN </code> in the project’s <code>.env</code> file.
          Restart <code>npm run dev</code> after saving.
        </p>
        <a className="map-token-link" href="https://account.mapbox.com/access-tokens/" target="_blank" rel="noopener noreferrer">
          Open Mapbox access tokens ↗
        </a>
      </div>
    );
  }

  const guide = activeMode === 'start'
    ? 'Tap the map to set your start pin'
    : activeMode === 'end'
      ? 'Tap the map to set your finish pin'
      : activeMode === 'campsite'
        ? 'Tap the map to add a tentative campsite'
        : 'Pinch to zoom · drag to pan';

  return (
    <div className={`map-surface ${activeMode ? 'map-add-mode' : ''}`}>
      <div ref={containerRef} className="map-container" role="region" aria-label="Interactive Pacific Crest Trail map" />
      <div className="map-floating-guide">
        {activeMode === 'campsite' ? <Plus size={15} /> : <Move size={15} />}
        {guide}
      </div>
      <div className="map-bottom-note">
        {trailStatus === 'ready'
          ? 'Trail line: Pacific Crest Trail Association · CC BY 4.0'
          : trailStatus === 'loading'
            ? 'Loading PCT trail line…'
            : 'PCT line unavailable — basemap still works'}
      </div>
      {mapError && <div className="map-error" role="alert">{mapError}</div>}
    </div>
  );
}
