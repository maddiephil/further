# Further

**Adventure planning with medication in mind.**

Further is a responsive web application designed to help people with complex medication routines plan long-distance backpacking trips. Developed as a senior capstone in Communication Design at Carnegie Mellon University, Further explores how thoughtful design can make outdoor adventure more accessible to people whose medication needs require additional planning.

The Pacific Crest Trail (PCT) serves as the primary use case. Further brings medication schedules, refill needs, trail information, and potential access locations into one place, helping hikers create a personalized plan to discuss with their healthcare team before departure.

## How it works

### 1. Add your medications

Search a medication research catalog, select the relevant formulation, enter a dosing schedule and available supply, and provide insurance and home-state information. Create a customizable illustrated badge to visually distinguish each medication throughout the experience.

### 2. Plan your route

Select starting and ending points along the PCT, enter trip dates, and estimate daily mileage. Further uses these inputs to estimate trip duration and locate medication needs along the route.

### 3. Plan medication access

Explore potential pharmacies, post offices, and other access locations near estimated medication checkpoints. Compare options and select stops based on your itinerary. When appropriate, Further offers the option to coordinate pickups for multiple medications at the same pharmacy, without changing the underlying dosing schedules.

### 4. Review and export

Review your journey, medication details, and proposed access stops in one place. Export the plan as a CSV spreadsheet or use the browser's print function to save a PDF for discussion with your healthcare provider or pharmacist.

## Design and accessibility

Further's visual identity draws inspiration from hiking badges, trail maps, and printmaking. Its interface uses custom illustrated SVGs, textured surfaces, rounded hexagonal medication badges, Dunbar Tall display typography, and DM Sans for supporting text.

The application is designed for both mobile and desktop, with responsive layouts, readable typography, visible focus states, and adaptable controls. Accessibility improvements are informed by WCAG guidance; full conformance has not been independently evaluated.

## Technical overview

- **Frontend:** React 19, JavaScript/JSX, Vite, and CSS
- **Mapping:** Custom PCT maps, trail-mile reference data, and Mapbox GL JS
- **Data:** CSV and JSON research datasets; Papa Parse for CSV processing
- **Integrations:** Google Sheets pharmacy data, CMS Marketplace API, and National Library of Medicine resources (RxNorm and DailyMed)
- **Icons and typography:** Lucide React and Adobe Fonts

## Run locally

Install [Node.js](https://nodejs.org/) (20 or later). From the complete project directory, run:

```bash
npm install
npm run dev
```

Open the localhost address printed in the terminal (typically `http://localhost:5173`).

For optional external integrations, create a `.env` file in the project root and configure the following as needed:

```dotenv
VITE_MAPBOX_PUBLIC_TOKEN=your_public_mapbox_token
PHARMACY_CSV_URL=your_published_pharmacy_sheet_csv_url
CMS_MARKETPLACE_API_KEY=your_server_side_api_key
```

Keep `.env` out of version control. Only public Mapbox tokens should use the `VITE_` prefix; never expose private API keys in frontend code. Published pharmacy sheets must contain public research data only, not personal health information.

To build, preview, or run the project's tests:

```bash
npm run build
npm run preview
npm test
```

For Vercel deployment, configure the corresponding environment variables in the project settings. The included `api/` handlers support the pharmacy, insurance, and medication evidence endpoints.

## Project structure

```text
src/
  components/    Application screens, maps, and interactive elements
  data/          PCT route and access-location reference data
  lib/           Medication, scheduling, planning, and export logic
  styles/        Design system and responsive layouts
  App.jsx        Application state and navigation
public/          SVG artwork, textures, and research CSVs
server/          Server-side API integrations
api/             Vercel API handlers
scripts/         Data preparation and audit utilities
tests/           Project tests
```

## Scope, safety, and privacy

Further is a design and research prototype, not a medical service, prescription fulfillment platform, or navigation tool. Estimated pickup dates, storage information, and access locations are intended to support planning and must be confirmed independently. Further does not verify stock, insurance coverage, refill eligibility, prescription transfers, refrigeration services, or the safety of a proposed medication plan.

Medication and trip details are held in the current application session; refreshing the page clears that plan. Exports may contain sensitive health information and should be handled securely. Use fictional medication information when demonstrating the prototype.

## Looking ahead

Future development could expand the supported trails, improve medication and pharmacy data verification, incorporate pharmacy opening hours, and explore secure saved plans and further accessibility and usability testing.

## Reference resources

- [Pacific Crest Trail Association — PCT data](https://www.pcta.org/discover-the-trail/maps/pct-data/)
- [DailyMed](https://dailymed.nlm.nih.gov/)
- [RxNorm APIs](https://lhncbc.nlm.nih.gov/RxNav/APIs/RxNormAPIs.html)
- [CMS Marketplace API](https://developer.cms.gov/marketplace-api/api-spec)
- [Mapbox GL JS](https://docs.mapbox.com/mapbox-gl-js/)

---

Further is built around a simple belief: medication access should be part of planning an adventure, not the reason someone decides against one.
