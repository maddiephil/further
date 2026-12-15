/**
 * Further insurance lookup: CMS Marketplace API (plan-level) + NLM RxNorm (drug IDs).
 * Never transmits a member ID or patient information, and never returns a fill approval.
 */
const CMS = 'https://marketplace.api.healthcare.gov/api/v1';
const RXNAV = 'https://rxnav.nlm.nih.gov/REST';
const MIN_MARKETPLACE_YEAR = 2016; // Availability is still determined by CMS per endpoint.
const MARKETPLACE_ID = /^[0-9]{5}[A-Za-z]{2}[A-Za-z0-9]{7}$/;
const RXCUI = /^[0-9]{1,10}$/;
const STATUS = new Set(['Covered', 'NotCovered', 'GenericCovered', 'DataNotProvided']);
const cache = new Map();

export function normalizeCoverageResponse(data, planId, rxcui) {
  const candidates = [];
  function scan(obj, depth = 0) {
    if (!obj || depth > 3) return;
    if (Array.isArray(obj)) { obj.forEach(x => scan(x, depth + 1)); return; }
    if (typeof obj !== 'object') return;
    const plan = String(obj.plan_id ?? obj.planId ?? '');
    const rx = String(obj.rxcui ?? obj.rxCui ?? '');
    if (plan && rx && Object.hasOwn(obj, 'coverage')) {
      if (plan.toUpperCase() === planId.toUpperCase() && rx === rxcui) candidates.push(obj);
      return;
    }
    Object.values(obj).forEach(x => { if (typeof x === 'object') scan(x, depth + 1); });
  }
  scan(data);
  if (candidates.length !== 1 || !STATUS.has(candidates[0].coverage)) {
    return { coverage: 'Unknown', reason: candidates.length > 1 ? 'Conflicting or duplicate coverage records' : 'No single matching documented coverage record' };
  }
  const item = candidates[0];
  return { coverage: item.coverage, genericRxCui: item.generic_rxcui || null, reason: null };
}

function json(res, code, data) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(data));
}
function error(res, code, message) { json(res, code, { error: message }); }
function str(value) { return String(value || '').trim(); }
function validYear(value) { const v = Number(value); const now = new Date().getUTCFullYear(); return Number.isInteger(v) && v >= Math.max(MIN_MARKETPLACE_YEAR, now - 3) && v <= now + 1; }

async function loadPublicJson(url, request = globalThis.fetch) {
  const cacheKey = url.origin + url.pathname + url.searchParams.toString().replace(/apikey=[^&]*/i,'apikey=[hidden]');
  const found = cache.get(cacheKey);
  if (found && found.expires > Date.now()) return found.value;
  const response = await request(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) {
    const err = new Error(`Official data service responded with HTTP ${response.status}`);
    err.httpStatus = response.status;
    throw err;
  }
  const data = await response.json();
  cache.set(cacheKey, { value: data, expires: Date.now() + 30 * 60 * 1000 });
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return data;
}

function source(name, documentation) {
  return { publisher: name, documentation, queriedAt: new Date().toISOString() };
}

export async function handleInsurance(req, res, { apiKey = process.env.CMS_MARKETPLACE_API_KEY || '', request = globalThis.fetch } = {}) {
  if (req.method !== 'GET') return error(res, 405, 'Only GET is supported');
  const u = new URL(req.url || '/', 'http://localhost');
  const action = u.searchParams.get('action') || 'health';
  const year = u.searchParams.get('year') || new Date().getFullYear();
  if (action === 'health') return json(res, 200, {
    cmsMarketplaceConfigured: Boolean(apiKey),
    rxNormAvailableWithoutKey: true,
    coveredMarkets: ['US ACA Marketplace plans with HIOS IDs only'],
    canVerifyInterstateRefills: false,
    warnings: ['No out-of-state refill, vacation override, prior authorization approval, pharmacy stock, or individual claim approval is verified.']
  });
  try {
    if (action === 'issuers') {
      // CMS publishes ACA Marketplace *issuers*, not a member's enrollment.
      // No personal details are sent. Manual free text remains available for other coverage.
      if (!apiKey) return error(res, 503, 'CMS Marketplace lookup is not configured');
      if (!validYear(year)) return error(res, 400, 'Select a supported Marketplace plan year');
      const state = str(u.searchParams.get('state')).toUpperCase();
      const q = str(u.searchParams.get('q')).toLocaleLowerCase('en-US');
      if (!/^[A-Z]{2}$/.test(state)) return error(res, 400, 'Choose a two-letter home state');
      if (q.length < 2 || q.length > 70) return error(res, 400, 'Type at least two characters of the insurer name');
      const results = new Map();
      // Pagination is bounded so an unusual large state cannot exhaust API quotas.
      for (let offset = 0; offset <= 200; offset += 100) {
        const url = new URL(`${CMS}/issuers`);
        for (const [key, value] of Object.entries({ year:String(year), state, limit:'100', offset:String(offset), apikey:apiKey }))
          url.searchParams.set(key, value);
        const raw = await loadPublicJson(url, request);
        const list = Array.isArray(raw?.issuers) ? raw.issuers : [];
        for (const item of list) {
          const name = str(item.name); const id = str(item.id);
          if (name.toLocaleLowerCase('en-US').includes(q) && /^\d{5}$/.test(id) &&
            (!item.state || String(item.state).toUpperCase() === state)) results.set(id, { id, name, state });
        }
        if (list.length < 100 || results.size >= 20) break;
      }
      return json(res, 200, {
        issuers:[...results.values()].sort((a,b)=>a.name.localeCompare(b.name)).slice(0,20),
        limitation:'Marketplace issuer suggestions are not proof of enrollment or pharmacy network participation.',
        source:source('CMS Marketplace API','https://developer.cms.gov/marketplace-api/api-spec')
      });
    }
    if (action === 'drugs') {
      const q = str(u.searchParams.get('q'));
      if (q.length < 3 || q.length > 100) return error(res, 400, 'Enter at least 3 characters (maximum 100)');
      const url = new URL(`${RXNAV}/drugs.json`);
      url.searchParams.set('name', q);
      const raw = await loadPublicJson(url, request);
      const unique = new Map();
      for (const group of raw?.drugGroup?.conceptGroup || []) {
        for (const item of group.conceptProperties || []) {
          if (RXCUI.test(String(item.rxcui)) && !unique.has(String(item.rxcui))) {
            unique.set(String(item.rxcui), { rxcui: String(item.rxcui), name: String(item.name || ''), type: group.tty || '' });
          }
        }
      }
      return json(res, 200, {
        drugs: [...unique.values()].slice(0, 60),
        note: 'Select the exact strength and formulation. A medication name alone is not enough for a coverage lookup.',
        source: source('US National Library of Medicine RxNorm', 'https://lhncbc.nlm.nih.gov/RxNav/APIs/api-RxNorm.getDrugs.html')
      });
    }
    if (action !== 'plan' && action !== 'coverage') return error(res, 400, 'Unsupported action');
    if (!apiKey) return error(res, 503, 'Add CMS_MARKETPLACE_API_KEY to your server .env file to enable plan-level lookups');
    if (!validYear(year)) return error(res, 400, 'Select a recent Marketplace plan year (current year, prior three years, or next year if available)');
    const planId = str(u.searchParams.get('planId')).toUpperCase();
    if (!MARKETPLACE_ID.test(planId)) return error(res, 400, 'Enter a 14-character Marketplace HIOS plan ID (not a member ID)');
    if (action === 'plan') {
      const url = new URL(`${CMS}/plans/${encodeURIComponent(planId)}`);
      url.searchParams.set('year', String(year));
      url.searchParams.set('apikey', apiKey);
      const raw = await loadPublicJson(url, request);
      const plan = raw?.plan;
      if (!plan || typeof plan !== 'object') return error(res, 502, 'CMS did not return a plan record');
      if (plan.id && String(plan.id).toUpperCase() !== planId) return error(res, 502, 'Plan ID mismatch in CMS response');
      return json(res, 200, {
        planId, year: Number(year), name: plan.name || null,
        issuerName: plan.issuer?.name || plan.issuer_name || null,
        verifiedPlanRecord: true,
        source: source('Centers for Medicare & Medicaid Services — Marketplace API', 'https://developer.cms.gov/marketplace-api/api-spec')
      });
    }
    const rxcui = str(u.searchParams.get('rxcui'));
    if (!RXCUI.test(rxcui)) return error(res, 400, 'Select a valid RxNorm product from the drug search');
    const url = new URL(`${CMS}/drugs/covered`);
    url.searchParams.set('year', String(year));
    url.searchParams.set('drugs', rxcui);
    url.searchParams.set('planids', planId);
    url.searchParams.set('apikey', apiKey);
    const raw = await loadPublicJson(url, request);
    const finding = normalizeCoverageResponse(raw, planId, rxcui);
    return json(res, 200, {
      planId, year: Number(year), rxcui,
      ...finding,
      scope: 'CMS Marketplace formulary status only — not a patient-specific approval',
      outOfStateFill: 'Unknown — requires insurance and pharmacy confirmation',
      earlyRefillOrVacationOverride: 'Unknown — requires plan approval',
      pharmacyNetwork: 'Unknown — not checked by this endpoint',
      source: source('Centers for Medicare & Medicaid Services — Marketplace API', 'https://developer.cms.gov/marketplace-api/api-spec')
    });
  } catch (e) {
    const upstreamUnavailable = e.httpStatus === 429 || e.httpStatus >= 500 || e.name === 'TimeoutError';
    return error(res, upstreamUnavailable ? 503 : 502, `Unable to verify with official source: ${e.message}`);
  }
}
