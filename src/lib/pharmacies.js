import Papa from 'papaparse';

const required = ['pharmacy_id', 'name', 'latitude', 'longitude'];

export function parsePharmacies(csv) {
  const { data, errors, meta } = Papa.parse(csv, { header: true, skipEmptyLines: 'greedy', transformHeader: h => h.trim().toLowerCase() });
  const missing = required.filter(field => !meta.fields?.includes(field));
  if (missing.length) throw Error(`Missing required CSV columns: ${missing.join(', ')}`);
  if (errors.length) throw Error(`CSV parsing error on row ${errors[0].row + 2}: ${errors[0].message}`);
  const seen = new Set();
  const records = data.map((row, idx) => {
    const latitude = Number(row.latitude);
    const longitude = Number(row.longitude);
    const id = String(row.pharmacy_id || '').trim();
    if (!id || seen.has(id)) throw Error(`Blank or duplicate pharmacy_id at CSV row ${idx + 2}`);
    if (!String(row.name || '').trim()) throw Error(`Missing name at CSV row ${idx + 2}`);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      throw Error(`Invalid latitude/longitude at CSV row ${idx + 2}`);
    }
    seen.add(id);
    return {
      id, name: String(row.name).trim(), address: row.address || '',
      city: row.city || '', state: row.state || '', latitude, longitude,
      phone: row.phone || '', website: row.website || '',
      networkStatus: row.network_status || 'Unknown',
      verifiedAt: row.verified_at || '', verificationSource: row.verification_source || '',
      notes: row.notes || ''
    };
  });
  return records;
}

export async function loadPharmacies() {
  const response = await fetch('/api/pharmacies', { cache: 'no-store' });
  if (!response.ok) throw Error(`Couldn't load sheet (${response.status}). Check your CSV publishing URL.`);
  return parsePharmacies(await response.text());
}

export function distanceMiles(a, b) {
  const radians = v => v * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const x = Math.sin(dLat/2)**2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon/2)**2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
