/**
 * Minimal RFC 4180-style CSV reader for our local research catalog.
 * Supports quoted commas, escaped quotes, CRLF and multiline cells.
 * Keeping this dependency-free lets the research catalog be validated in Node.
 */
export function readCsvObjects(csvText) {
  const text = String(csvText ?? '').replace(/^\uFEFF/, '');
  const records = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  function endField() { row.push(field); field = ''; }
  function endRow() {
    endField();
    if (row.some((cell) => cell.trim() !== '')) records.push(row);
    row = [];
  }

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') inQuotes = false;
      else field += char;
    } else if (char === '"' && field.length === 0) {
      inQuotes = true;
    } else if (char === ',') {
      endField();
    } else if (char === '\n') {
      endRow();
    } else if (char === '\r' && text[i + 1] === '\n') {
      endRow();
      i++;
    } else if (char === '\r') {
      endRow();
    } else {
      field += char;
    }
  }
  if (inQuotes) throw Error('Medication CSV ends inside a quoted cell.');
  if (field.length > 0 || row.length > 0) endRow();
  if (!records.length) return { headers: [], rows: [] };
  const headers = records.shift().map((name) => name.trim());
  if (new Set(headers).size !== headers.length) throw Error('Medication CSV contains duplicate column names.');
  const rows = records.map((cells, index) => {
    if (cells.length !== headers.length) {
      throw Error(`Medication CSV row ${index + 2} has ${cells.length} fields; expected ${headers.length}.`);
    }
    return Object.fromEntries(headers.map((name, column) => [name, cells[column]]));
  });
  return { headers, rows };
}
