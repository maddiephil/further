import React, { useEffect, useState } from 'react';
import '../styles/insurance-coverage-check.css';

const ENDPOINT = '/api/insurance';
async function lookup(params) {
  const query = new URLSearchParams(params);
  const response = await fetch(`${ENDPOINT}?${query}`);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Lookup failed (${response.status})`);
  return data;
}

const DISPLAY = {
  Covered: 'Listed as covered in Marketplace formulary data',
  NotCovered: 'Listed as not covered in Marketplace formulary data',
  GenericCovered: 'A generic alternative is listed as covered; the selected brand is not confirmed',
  DataNotProvided: 'The plan has not provided a coverage determination in this dataset',
  Unknown: 'Not verified in this dataset'
};

export default function InsuranceCoverageCheck({ profile, onChange, medicationName = '' }) {
  const [planYear, setPlanYear] = useState(String(new Date().getFullYear()));
  const [query, setQuery] = useState(medicationName || '');
  const [drugs, setDrugs] = useState([]);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [plan, setPlan] = useState(null);
  const [coverage, setCoverage] = useState(null);
  const [configured, setConfigured] = useState(null);
  const planId = profile?.cmsMarketplacePlanId || '';

  useEffect(() => { if (medicationName) { setQuery(medicationName); setSelected(null); setDrugs([]); setCoverage(null); } }, [medicationName]);
  useEffect(() => {
    let alive = true;
    lookup({ action: 'health' }).then(x => { if (alive) setConfigured(x.cmsMarketplaceConfigured); })
      .catch(() => { if (alive) setConfigured(false); });
    return () => { alive = false; };
  }, []);

  async function findDrugs() {
    setBusy(true); setError(''); setDrugs([]); setSelected(null); setCoverage(null);
    try { const data = await lookup({ action: 'drugs', q: query }); setDrugs(data.drugs || []); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function verify() {
    setBusy(true); setError(''); setCoverage(null); setPlan(null);
    try {
      // Plan validation is intentional: never equate an arbitrary text plan name to a verified plan ID.
      const p = await lookup({ action: 'plan', planId: planId.trim(), year: planYear });
      setPlan(p);
      const c = await lookup({ action: 'coverage', planId: planId.trim(), rxcui: selected.rxcui, year: planYear });
      setCoverage(c);
      // Store only public, plan-level evidence for user-initiated export.
      // This does NOT store member IDs or establish permission to refill.
      if (['Covered', 'NotCovered', 'GenericCovered', 'DataNotProvided', 'Unknown'].includes(c.coverage)) {
        onChange((previous) => {
          const old = previous.publicCoverageFindings || [];
          const finding = {
            planId: c.planId,
            year: c.year,
            rxcui: c.rxcui,
            drugName: selected.name,
            coverage: c.coverage,
            sourceUrl: c.source?.documentation || '',
            queriedAt: c.source?.queriedAt || '',
          };
          return { ...previous, publicCoverageFindings: [
            ...old.filter((row) => !(row.planId === finding.planId && row.year === finding.year && row.rxcui === finding.rxcui)),
            finding,
          ] };
        });
      }
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const updatePlanId = (value) => {
    onChange(prev => ({ ...prev, cmsMarketplacePlanId: value.toUpperCase(), publicCoverageFindings: [] }));
    setCoverage(null); setPlan(null);
  };

  return (
    <section className="further-coverage" aria-label="Optional public insurance coverage lookup">
      <h4>Check public plan coverage <span className="further-coverage__tag">Beta</span></h4>
      <p>Free official-source lookup for <strong>ACA Marketplace plans</strong>. It does not verify private employer plans, most Medicaid plans, Medicare Part D, or permission to refill while traveling.</p>
      <div className="further-coverage__grid">
        <label>Marketplace HIOS plan ID
          <input value={planId} maxLength="14" placeholder="14-character plan ID (not member ID)" onChange={e => updatePlanId(e.target.value)} />
        </label>
        <label>Plan year
          <select value={planYear} onChange={e => {setPlanYear(e.target.value);setCoverage(null);}}>
            {[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>
      <p className="further-coverage__hint">Find your plan's HIOS ID in Marketplace enrollment details. Your insurance card's member ID is different and must not be entered here.</p>
      <label>Medication (exact formulation and strength)
        <input value={query} onChange={e => {setQuery(e.target.value);setSelected(null);setDrugs([]);setCoverage(null);}} placeholder="e.g., Enbrel" />
      </label>
      <button type="button" className="further-coverage__button" disabled={busy || query.trim().length < 3} onClick={findDrugs}>{busy ? 'Checking…' : 'Find exact drug in RxNorm'}</button>
      {drugs.length > 0 && <label>Choose your medication product
        <select value={selected?.rxcui || ''} onChange={e => {setSelected(drugs.find(d => d.rxcui === e.target.value) || null);setCoverage(null);}}>
          <option value="">Choose matching product and strength</option>
          {drugs.map(drug => <option value={drug.rxcui} key={drug.rxcui}>{drug.name} (RxCUI {drug.rxcui})</option>)}
        </select>
      </label>}
      {drugs.length === 0 && !busy && !error && selected === null && <p className="further-coverage__hint">Drug names are resolved by the US National Library of Medicine (RxNorm), without a key.</p>}
      {configured === false && <p className="further-coverage__hint">CMS plan checking is not configured. Add your CMS Marketplace API key to your server's environment. Drug search still works.</p>}
      <button type="button" className="further-coverage__button further-coverage__button--primary" disabled={busy || !selected || planId.trim().length !== 14 || configured === false} onClick={verify}>Check official Marketplace plan formulary</button>
      {error && <p role="alert" className="further-coverage__error">{error}</p>}
      {coverage && <div role="status" className="further-coverage__result">
        <strong>{DISPLAY[coverage.coverage] || 'Coverage status unrecognized'}</strong>
        <p>Plan: {plan?.name || coverage.planId} {plan?.issuerName ? `· ${plan.issuerName}` : ''} · {coverage.year}</p>
        <p>Medication: {selected?.name} · RxCUI {coverage.rxcui}</p>
        <p>Checked {new Date(coverage.source.queriedAt).toLocaleDateString()} · <a href={coverage.source.documentation} target="_blank" rel="noreferrer">Official CMS API documentation</a></p>
        <p><strong>Still unknown:</strong> out-of-state filling, pharmacy network, early refill/vacation override, prior authorization approval and availability. Confirm with your insurer, prescriber and destination pharmacy.</p>
      </div>}
      <p className="further-coverage__footnote">Public plan identifiers only. No names, dates of birth, member IDs or prescription histories are sent. Findings are informational, not authorization to dispense.</p>
    </section>
  );
}
