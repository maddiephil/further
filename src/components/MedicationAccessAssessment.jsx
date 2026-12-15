import { assessMedicationAccess } from '../lib/access-planning.js';
import '../styles/medication-access.css';

/** A short planning summary. All evidence and cautions live in optional details. */
export default function MedicationAccessAssessment({ medicine, trip, product, editable = false, onEditSupply }) {
  const result = assessMedicationAccess(medicine, trip, product);
  const count = result.isPerDoseScheduleCalculated ? result.accessNeedCount : result.supply?.ready ? result.pickupCount : null;
  const supply = result.supply;
  return <section className="med-access-assessment" aria-label={`Planning assessment for ${medicine.name}`}>
    <span className="med-access-eyebrow">PROVISIONAL ACCESS PLAN</span>
    <h2>{medicine.name}</h2>
    <p className="med-access-hero">
      {result.infusion ? 'Coordinate clinical infusion services'
        : result.injectable ? 'Plan pharmacy pickups'
        : result.sensitive ? 'Storage-sensitive: plan pharmacy access'
        : result.route === 'carry-review' ? 'Review carrying your supply'
        : 'Review your medication supply'}
    </p>
    <p className="med-access-count">{count === null ? 'Medication access needs not calculated' : result.isPerDoseScheduleCalculated ? `${count} scheduled injection access ${count === 1 ? 'need' : 'needs'}` : `${count} estimated pickup ${count === 1 ? 'batch' : 'batches'}`}</p>
    <p className="med-access-secondary">{supply.ready
      ? `${supply.dosesNeeded} dose units across ${supply.scheduledDays} scheduled days, with ${supply.dosesOnHand} at departure and ${supply.dosesPerFill} per fill.`
      : 'Prescription fill quantities and eligibility still require confirmation; scheduled access needs are shown separately.'}</p>
    {editable && onEditSupply && <button type="button" className="med-access-edit" onClick={onEditSupply}>
      {result.supplyCalculated ? 'Edit dose & supply details' : 'Add dose & supply details'}
    </button>}
    {result.checkpoints.length > 0 && <p className="med-access-secondary">First need-by date: {result.checkpoints[0]}{result.checkpoints.length > 1 ? ` · ${result.checkpoints.length} dates to review` : ''}. Plan access before the medication is needed.</p>}
    {result.storageKnown && product?.standardStorage
      ? <p className="med-access-storage-short"><strong>Storage:</strong> {product.standardStorage}{product.standardStorageTemp ? ` · ${product.standardStorageTemp}` : ''}</p>
      : <p className="med-access-storage-short"><strong>Storage:</strong> Exact requirements need verification.</p>}
    <details className="med-access-details">
      <summary>What still needs confirming?</summary>
      <ul>{result.review.map((item, i) => <li key={i}>{item}</li>)}</ul>
      {product?.sourceUrl?.startsWith('https://') && <a href={product.sourceUrl} target="_blank" rel="noreferrer">Review medication source</a>}
      <p>These are planning estimates, not confirmation of a refill, delivery, safe storage, or insurance coverage.</p>
    </details>
  </section>;
}
