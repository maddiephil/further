# Further — thru-hiking medication access planner

**Capstone prototype · v0.1**

A runnable React web app based on a four-part planning workflow: Medications → Trip → Access planning → Review & export.

## Quick start

Prerequisites: [Node.js](https://nodejs.org/) 20+ and a text editor such as VS Code.

```bash
npm install
cp .env.example .env
npm run dev
```

Open the localhost link displayed by Vite. The medication flow, trip forms, access pathways, CSV import, editing, and exports work without Mapbox. To enable interactive mapping, set `VITE_MAPBOX_PUBLIC_TOKEN` in `.env` to your **public** Mapbox token and restart Vite. Restrict that token to your domains in Mapbox settings. Never embed secret tokens in the frontend.

## Your Google Sheet as a read-only pharmacy database

1. Start with your existing pharmacy spreadsheet. **Work from a pharmacy-only copy** containing no personal or patient data.
2. Make a worksheet with these exact column headings (also see `public/pharmacy-sheet-template.csv`):

   | Column | Purpose |
   | --- | --- |
   | `pharmacy_id` | Unique permanent ID, e.g. `pct-ca-001` |
   | `name` | Pharmacy business name |
   | `address`, `city`, `state` | Physical location |
   | `latitude`, `longitude` | Numeric decimal coordinates (W is negative longitude) |
   | `phone`, `website` | Public contact details |
   | `network_status` | Use `Unknown` unless a specific insurance network check is documented. Coverage is user-plan-specific. |
   | `verified_at` | `YYYY-MM-DD` when last checked |
   | `verification_source` | Official pharmacy directory URL or other directly retrievable citation |
   | `notes` | Public information / accessibility / potential services, **not** private medication information |

3. In Google Sheets, choose **File → Share → Publish to web**. Choose only the pharmacy-only tab, then **Comma-separated values (.csv)**, and copy the published CSV link. Anything published may be accessible to people outside your team. Avoid publishing any sensitive data, draft research, or unpublished operational details.
4. Paste that URL in your local `.env` as `PHARMACY_CSV_URL` (no quotes), then restart the development server.
5. The app requests `/api/pharmacies`, served by a Vite development proxy. A matching Vercel serverless handler is included in `api/pharmacies.js`. This is a read-only connection; user changes in the app do not change your sheet. Sheet updates can take a few minutes to appear after publication.
6. If you're still formatting the spreadsheet, use **Import CSV** inside Access planning; it works without a Google Sheet, but is temporary and replaces currently displayed pharmacy data.

**Data quality notes:** A pharmacy marker means a candidate location exists in your dataset; it does *not* mean the pharmacy will fill a prescription, accept a person's insurance, have stock, offer refrigeration, or support interstate transfers. Treat `verified_at` as the last date the *record* was checked, not guaranteed service. Do not use a radius from a trail point as proof of road or trail access.

### Deployment

The included `api/pharmacies.js` route is designed for **Vercel**. Deploy the project, set `VITE_MAPBOX_PUBLIC_TOKEN` and `PHARMACY_CSV_URL` in Vercel's environment settings, and build with `npm run build`. When previewing with Vite, the custom development middleware serves the same route. Other hosts need an equivalent proxy endpoint or a reliable allowed-CORS data API. The server-side environment variable hides the URL from the frontend bundle, but **does not make published Sheets private**.

## Mapbox + official PCT geography

The map uses Mapbox GL JS with the Outdoors style. The PCT centerline is fetched from a **PCTA / ArcGIS public geospatial service** using a GeoJSON query:

`https://services6.arcgis.com/HvbabY0grzgZwGW1/ArcGIS/rest/services/Pacific_Crest_Trail_Center_Line_/FeatureServer/8/query?where=1%3D1&outFields=FID&outSR=4326&f=geojson`

The on-map attribution references PCTA and its CC BY 4.0 license. Official source and updates: https://www.pcta.org/discover-the-trail/maps/pct-data/

The PCT overlay loads opportunistically. If the ArcGIS server is unavailable or blocks browser requests, the map still works but the PCT line will not be shown, and a warning will appear. For production, download PCTA's current official GeoJSON and host a versioned copy yourself, retaining attribution and recording its release date. Plan a yearly trail dataset review after the PCTA update.

Campsite pins are **user-placed coordinates only** and can be dragged; they are not pre-approved sites or snapped to the trail. Start/end fields are manual labels, not routing or mileage calculations. This prototype does not calculate actual hiking travel times, services, detours, accessible transport, or medication need forecasts.

## What works in this starter

- Add, edit, and remove multiple medications; choose visually differentiated badge colors.
- Enter routine, refill cadence, and storage considerations.
- Set trail, general start/end labels, dates, hiking pace goal, and focus map by PCT region.
- Add and drag custom campsite markers on the Mapbox map; rename/date/remove pins.
- Load pharmacy data from published Google Sheet (CSV) or import a local CSV.
- Search, inspect, and select pharmacy candidates from your own dataset.
- Toggle between extended supply, planned refill, and combination *discussion pathways*.
- Show estimated refill checkpoints derived only from **user-provided** dates/intervals.
- Build an editable draft list of pharmacy stops with dates, notes, and linked medication names.
- Export full plan to CSV (spreadsheet-compatible) or print to PDF (browser Print → Save as PDF).
- Responsive desktop/tablet/mobile layout with accessible buttons, labels, and focus states.

## Privacy, scope, and product safety

- **No server-side user account or health storage.** Medication and trip state is in React memory. Reloading the page clears it. Do not treat it as a trustworthy medical record, backup, or offline tool.
- CSV/PDF exports may contain personal medical information; advise users to save, transmit, and delete files securely.
- Never put medication histories, patient names, or insurance account IDs in the public pharmacy Google Sheet.
- Don't automatically recommend particular medication refill methods, temperatures, extra dosages, mailing methods, or transfer eligibility from drug name alone.
- Don't claim verified stock, insurance coverage, pharmacy services, refill eligibility, or legal transfer permission without an appropriate current source and the user's own pharmacy/insurer verification.
- The current version is a **planning prototype**, not a prescription routing tool, HIPAA-assessed healthcare application, safety-critical navigation system, or clinician-approved plan.
- If this becomes a public product, research privacy/security regulatory responsibilities, threat models, accessibility evaluations, state law differences, backend authentication, secure encrypted storage, human verification, liability, offline features, and operational data stewardship with qualified professionals.

## Next development milestones

1. Import and normalize your existing pharmacy spreadsheet; manually verify a small PCT corridor (e.g., 8–15 stops). Fill source URLs and checked dates.
2. Add PCTA mile markers / trail distance indexing and calculate **along-trail** distance, not straight-line distance. This can power medication checkpoint proximity without misrepresenting access.
3. Add user itinerary segments, editable campsite notes, and travel-pace-aware dates with clear assumptions.
4. Build an explicit check-off workflow for pharmacy/insurer/prescriber confirmations rather than displaying unqualified assurance.
5. Add medication-specific planning caveats reviewed by licensed experts; do not algorithmically decide safe storage, ordering, dispensing, or dose changes.
6. Conduct moderated usability tests on both high-detail and low-detail hike planning modes, and test with keyboard and screen readers.
7. Build secure accounts / consent / data export-delete controls **before** retaining personal medication details beyond an in-memory prototype.

## Project files

- `src/App.jsx` — screens, UI state, pharmacy selection, planning checkpoints
- `src/components/TrailMap.jsx` — Mapbox map, official PCT overlay, draggable markers
- `src/lib/pharmacies.js` — CSV parsing and input validation
- `src/lib/exports.js` — CSV export and browser PDF print
- `src/styles.css` — visual system and responsive layouts
- `vite.config.js` — local read-only Google Sheet CSV proxy
- `api/pharmacies.js` — Vercel production proxy
- `public/pharmacy-sheet-template.csv` — spreadsheet column template

## Up-to-date references

- Mapbox GL JS docs: https://docs.mapbox.com/mapbox-gl-js/
- Mapbox pricing: https://docs.mapbox.com/mapbox-gl-js/guides/pricing/
- Mapbox draggable marker API: https://docs.mapbox.com/mapbox-gl-js/guides/add-your-data/markers/
- PCTA trail and licensing: https://www.pcta.org/discover-the-trail/maps/pct-data/
- Google's publishing guide: https://support.google.com/docs/answer/183965
