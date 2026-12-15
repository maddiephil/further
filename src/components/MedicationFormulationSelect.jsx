import { matchingProducts, selectMedicationProduct } from '../lib/medications.js';
import '../styles/medication-formulation.css';

/**
 * After a name match, choose the exact product before applying its storage record.
 * Selecting a generic name does not assume that any brand is equivalent.
 */
export default function MedicationFormulationSelect({form, setForm, catalog, products, idPrefix = 'med-product', compact = false, nameIdOverride = ''}) {
  const options = matchingProducts(catalog, products, nameIdOverride || form.catalogId);
  if (!options.length) return null;
  const selectedProduct = options.find((product) => product.id === form.formulationId);
  return (
    <div className="med-product-field">
      <label htmlFor={idPrefix}>Exact medication formulation</label>
      <select
        id={idPrefix}
        value={options.some((p) => p.id === form.formulationId) ? form.formulationId : ''}
        onChange={(event) => {
          const product = options.find((p) => p.id === event.target.value);
          if (product) setForm((previous) => ({ ...selectMedicationProduct(previous, product), catalogId: nameIdOverride || previous.catalogId }));
          else setForm((previous) => ({ ...previous, formulationId: '', medicationRoute: '', medicationForm: '', specificForm: '', productBrandName: '' }));
        }}
      >
        <option value="">Choose the version on your prescription label</option>
        {options.map((product) => (
          <option key={product.id} value={product.id}>
            {[product.brandName || product.genericName, product.form, product.specificForm].filter(Boolean).join(' · ')}
          </option>
        ))}
      </select>
      {selectedProduct && /^https:\/\//.test(selectedProduct.sourceUrl) && (
        <p className="med-product-source-note"><a href={selectedProduct.sourceUrl} target="_blank" rel="noopener noreferrer">View product label</a></p>
      )}
    </div>
  );
}
