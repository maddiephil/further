import { useEffect, useId, useState } from 'react';
import { RESIDENCE_OPTIONS } from '../lib/residence.js';

/** Public Marketplace issuers can be suggested; a company name never proves
 * enrollment, out-of-state coverage, or network status. Manual entry is always allowed. */
export default function InsuranceProfileFields({ profile, onChange, idPrefix = 'insurance', compact = false }) {
  const [issuers, setIssuers] = useState([]);
  const [suggestionError, setSuggestionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [exactPlanBusy, setExactPlanBusy] = useState(false);
  const [planNotice, setPlanNotice] = useState('');
  const [focused, setFocused] = useState(false);
  const [planFocused, setPlanFocused] = useState(false);
  const suggestionId = useId();
  const planSuggestionId = useId();
  const commonPlanTypes = ['PPO', 'HMO', 'EPO', 'POS', 'HDHP'];
  const planQuery = String(profile.insurancePlan || '').trim().toLowerCase();
  const planHints = [...new Set([profile.cmsPlanVerifiedName, ...commonPlanTypes].filter(Boolean))]
    .filter(value => value.toLowerCase().includes(planQuery) && value.toLowerCase() !== planQuery).slice(0, 6);
  const query = String(profile.insuranceProvider || '').trim();
  const state = String(profile.homeState || '');

  useEffect(() => {
    const controller = new AbortController();
    if (query.length < 2 || !state || profile.cmsIssuerName === query) { setIssuers([]);return () => controller.abort(); }
    const timer = setTimeout(async () => {
      setBusy(true);setSuggestionError('');
      try {
        const params = new URLSearchParams({action:'issuers', state, q:query, year:String(new Date().getFullYear())});
        const response = await fetch(`/api/insurance?${params}`, {signal:controller.signal});
        if (!response.ok) throw Error('Marketplace suggestions unavailable');
        const data = await response.json();
        if (!controller.signal.aborted) setIssuers(data.issuers || []);
      } catch (error) {
        if (!controller.signal.aborted) {setIssuers([]);setSuggestionError('Type your company manually if suggestions are unavailable.');}
      } finally {if(!controller.signal.aborted) setBusy(false);}
    }, 340);
    return () => {clearTimeout(timer);controller.abort();};
  }, [query,state,profile.cmsIssuerName]);

  const chooseIssuer = issuer => {
    onChange(previous => ({...previous, insuranceProvider:issuer.name, cmsIssuerName:issuer.name, cmsIssuerId:issuer.id,
      cmsMarketplacePlanId:'', publicCoverageFindings:[] }));
    setIssuers([]);setFocused(false);
  };
  async function lookupExactPlan() {
    if (!/^\d{5}[A-Za-z]{2}[A-Za-z0-9]{7}$/.test(profile.cmsMarketplacePlanId || '')) {
      setPlanNotice('Enter a 14-character Marketplace plan ID, not your member ID.');return;
    }
    setExactPlanBusy(true);setPlanNotice('');
    try {
      const params = new URLSearchParams({ action:'plan', planId:profile.cmsMarketplacePlanId,
        year:String(new Date().getFullYear()) });
      const response = await fetch(`/api/insurance?${params}`);
      const result = await response.json();
      if (!response.ok || !result.verifiedPlanRecord) throw Error(result.error || 'Plan not found');
      onChange(previous => ({...previous, insurancePlan:result.name || previous.insurancePlan,
        insuranceProvider:result.issuerName || previous.insuranceProvider,
        cmsPlanVerifiedYear:result.year, cmsPlanVerifiedName:result.name || '', publicCoverageFindings:[] }));
      setPlanNotice('Matched to a CMS Marketplace plan record. This does not confirm your enrollment.');
    } catch {setPlanNotice('CMS could not match this plan ID. You can enter your plan manually.');}
    finally {setExactPlanBusy(false);}
  }
  return <div className="insurance-profile-fields">
    <div className="insurance-profile-field">
      <label className="sr-only" htmlFor={`${idPrefix}-state`}>Home state or territory</label>
      <select id={`${idPrefix}-state`} required value={state}
        onChange={event => onChange(previous => ({...previous, homeState:event.target.value,
          cmsIssuerName:'',cmsIssuerId:'', cmsMarketplacePlanId:'',publicCoverageFindings:[]}))}>
        <option value="">Choose your home state or territory</option>
        {RESIDENCE_OPTIONS.map(([code,name]) => <option key={code} value={code}>{name}</option>)}
      </select>
    </div>
    <div className="insurance-profile-field insurance-profile-autocomplete">
      <label htmlFor={`${idPrefix}-provider`}>Health insurance company</label>
      <input id={`${idPrefix}-provider`} required type="text" autoComplete="off" maxLength={120}
        role="combobox" aria-autocomplete="list" aria-expanded={focused && issuers.length > 0}
        aria-controls={focused && issuers.length > 0 ? suggestionId : undefined}
        placeholder="Start typing insurer name" value={profile.insuranceProvider || ''}
        onFocus={() => setFocused(true)}
        onBlur={() => {setTimeout(()=>setFocused(false),120);}}
        onChange={event => onChange(previous => ({...previous, insuranceProvider:event.target.value,
          cmsIssuerName:'',cmsIssuerId:'', cmsMarketplacePlanId:'',publicCoverageFindings:[]}))}/>
      {focused && issuers.length > 0 && <ul className="insurance-profile-suggestions" role="listbox" id={suggestionId}>
        {issuers.map(item => <li key={item.id} role="option" aria-selected="false">
          <button type="button" onPointerDown={event => event.preventDefault()} onClick={()=>chooseIssuer(item)}>
            {item.name}<small>Marketplace issuer · {state}</small>
          </button></li>)}
      </ul>}
      {busy && <small className="insurance-profile-hint">Searching Marketplace issuers…</small>}
      {!busy && suggestionError && focused && <small className="insurance-profile-hint">{suggestionError}</small>}
    </div>
    <div className="insurance-profile-field insurance-profile-autocomplete">
      <label htmlFor={`${idPrefix}-plan`}>Insurance plan name</label>
      <input id={`${idPrefix}-plan`} required type="text" maxLength={160}
        placeholder="Start typing your plan or plan type" autoComplete="off"
        role="combobox" aria-autocomplete="list" aria-expanded={planFocused && planHints.length > 0}
        aria-controls={planFocused && planHints.length > 0 ? planSuggestionId : undefined}
        onFocus={()=>setPlanFocused(true)} onBlur={()=>setTimeout(()=>setPlanFocused(false),120)}
        value={profile.insurancePlan || ''} onChange={event=>onChange(previous=>({...previous, insurancePlan:event.target.value, cmsPlanVerifiedYear:null, cmsPlanVerifiedName:'', cmsMarketplacePlanId:'', publicCoverageFindings:[]}))} />
      {planFocused && planHints.length > 0 && <ul className="insurance-profile-suggestions" role="listbox" id={planSuggestionId}>
        {planHints.map(name => <li key={name} role="option" aria-selected="false">
          <button type="button" onPointerDown={event=>event.preventDefault()} onClick={()=>{
            onChange(previous=>({...previous,insurancePlan:name, cmsPlanVerifiedYear:null, cmsPlanVerifiedName:'', cmsMarketplacePlanId:'', publicCoverageFindings:[]}));setPlanFocused(false);
          }}>{name}</button>
        </li>)}
      </ul>}
    </div>
    <details className="insurance-exact-plan">
      <summary>Find my Marketplace plan (optional)</summary>
      <p>Have a 14-character HIOS plan ID? Look it up to fill in your plan name. This is not your member ID, and an insurer name alone cannot identify your plan.</p>
      <label htmlFor={`${idPrefix}-planid`}>Marketplace plan ID</label>
      <div className="insurance-exact-plan__lookup">
        <input id={`${idPrefix}-planid`} inputMode="text" maxLength={14}
          value={profile.cmsMarketplacePlanId || ''} placeholder="14-character HIOS plan ID"
          onChange={event => onChange(previous=>({...previous,cmsMarketplacePlanId:event.target.value.toUpperCase(),publicCoverageFindings:[]}))}/>
        <button type="button" disabled={exactPlanBusy || !/^\d{5}[A-Za-z]{2}[A-Za-z0-9]{7}$/.test(profile.cmsMarketplacePlanId || '')}
          onClick={lookupExactPlan}>{exactPlanBusy?'Checking…':'Find plan'}</button>
      </div>
      {planNotice && <p role="status">{planNotice}</p>}
    </details>
  </div>;
}
