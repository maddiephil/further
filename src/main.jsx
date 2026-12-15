import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/design-tokens.css';
import './styles.css';
import './styles/mobile-onboarding.css';
import './styles/badge-builder.css';
import './styles/svg-badge-picker.css';

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);

// Final layout overrides: guided desktop steps and interactive PCT access map.
import './styles/pct-guided-map.css';

import './styles/onboarding-v26.css';

import './styles/onboarding-v27.css';

// Final, scoped visual system and mobile export review (v28).
import './styles/onboarding-v28.css';
import './styles/review-export-v28.css';

// Further v30: mobile map chooser, updated brand art, and review controls.
import './styles/onboarding-v30.css';

// Further v31 — corrected schedule counts, larger map SVG, untruncated selectors.
import './styles/onboarding-v31.css';

// v33 responsive map layout (imported last to override legacy mobile-only map rules).
import './styles/onboarding-v33.css';

// v34 hexagonal badge swatches, inverse palette, and textured map layer.
import './styles/onboarding-v34.css';

// v35 compact badge editor and proportional map-on-top route layout.
import './styles/onboarding-v35.css';
import './styles/onboarding-v36.css';

// Further v37 trip-first access and large route controls.
import './styles/onboarding-v37.css';

// Further v38: simplified route picker, trip-overview navigation, and pace cards.
import './styles/onboarding-v38.css';

// Further v39 — two-row badges, concise planning dialogs, combined stop/pacing review.
import './styles/onboarding-v39.css';

// v40: compact 4+3 badges, aligned wizard controls, stable access cards.
import './styles/onboarding-v40.css';

// v41: badge carousel, CMS Marketplace issuer autocomplete and compact maps/cards.
import './styles/onboarding-v41.css';

// v42 route map, Dunbar dialogs and saved-medication overview
import './styles/onboarding-v42.css';

// Further v43: route SVG repair, saved-medication card, and export refinements.
import './styles/onboarding-v43.css';

// Further v49: compact field layout, map controls and 10px corner system.
import './styles/onboarding-v49.css';

// Further v50 — icon-only mobile nav, progress grain, and layout corrections.
import './styles/onboarding-v50.css';

// v51 unified logo, rounded home tiles, selected lime surfaces and schedule type.
import './styles/onboarding-v51.css';

// v52: fixed badge preview stage and alignment of Illustrator badge artboards.
import './styles/onboarding-v52.css';

// v53: two-tone smaller wordmark and full-width bottom navigation.
import './styles/onboarding-v53.css';

// v56 — logo in the bottom bar, nav icons to the right, no top wordmarks.
import './styles/onboarding-v56.css';

// v57: mobile notch safe areas, 3-icon bottom bar, and compact wizard endings.
import './styles/onboarding-v57.css';

// v58: compact, clinically clear export and consistent link-style Edit actions.
import './styles/onboarding-v58.css';

// Restored responsive refinements (these files existed but were not imported).
import './styles/onboarding-v59.css';
import './styles/onboarding-v60-desktop.css';
import './styles/onboarding-v61.css';
import './styles/onboarding-v62-final.css';

// Unified mobile navigation and wizard typography (final cascade).
import './styles/onboarding-v63-mobile-consistency.css';

// v64: match access-map starting height to the medication wizard on mobile.
import './styles/onboarding-v64-map-spacing.css';

// v65: consistent Home-style navigation and Dunbar Tall Extra Bold display headings.
import './styles/onboarding-v65-nav-dunbar.css';

// v66: harmonize Schedule typography with other medication setup pages.
import './styles/onboarding-v66-schedule-parity.css';

// v67: match trip dates and pace typography to the medication screens.
import './styles/onboarding-v67-trip-type.css';

// The sole mobile footer implementation (previous conflicting rules retired).
import './styles/onboarding-v68-canonical-navigation.css';

// v81 — Adobe Fonts, coordinated pickups, and medication status cards.
import './styles/further-v81.css';

// v82: Adobe Dunbar display headings and mobile/desktop readability audit.
import './styles/further-v82-typography.css';
