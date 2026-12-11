import * as XLSX from 'xlsx';
import type { FileMetadata, ParseFileResult, SkuRecord } from '../types/sku';

const ALLOWED_EXTENSIONS = new Set(['csv', 'xlsx', 'xls']);

const SKU_ID_EXACT_ALIASES = [
  'sku id',
  'skuid',
  'sku',
  'item code',
  'itemcode',
  'item id',
  'itemid',
  'sku code',
  'skucode',
  'product code',
  'productcode',
  'product id',
  'productid',
  'article code',
  'article id',
  'material code',
  'barcode',
  'ean',
  'upc',
  'code',
  'id',
];

const DESCRIPTION_EXACT_ALIASES = [
  'sku description',
  'skudescription',
  'product description',
  'productdescription',
  'item description',
  'itemdescription',
  'description',
  'desc',
  'product name',
  'productname',
  'item name',
  'itemname',
  'sku name',
  'skuname',
  'title',
  'name',
];

export function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectColumns(headers: string[]): {
  skuIdIndex: number;
  descriptionIndex: number;
} {
  const normalized = headers.map((h) => normalizeHeader(h));

  let skuIdIndex = -1;
  for (const alias of SKU_ID_EXACT_ALIASES) {
    const idx = normalized.findIndex((h) => h === alias);
    if (idx !== -1) {
      skuIdIndex = idx;
      break;
    }
  }

  if (skuIdIndex === -1) {
    skuIdIndex = normalized.findIndex(
      (h) =>
        h.includes('sku') &&
        !h.includes('desc') &&
        !h.includes('name') &&
        !h.includes('title')
    );
  }

  let descriptionIndex = -1;
  for (const alias of DESCRIPTION_EXACT_ALIASES) {
    const idx = normalized.findIndex((h, i) => i !== skuIdIndex && h === alias);
    if (idx !== -1) {
      descriptionIndex = idx;
      break;
    }
  }

  if (descriptionIndex === -1) {
    descriptionIndex = normalized.findIndex(
      (h, i) =>
        i !== skuIdIndex &&
        (h.includes('description') || h.includes('desc') || h.includes('product name'))
    );
  }

  return { skuIdIndex, descriptionIndex };
}

function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function readCellAsExactString(cell: XLSX.CellObject | undefined): string {
  if (!cell || cell.t === 'z') return '';

  if (cell.t === 's') {
    return String(cell.v ?? '').trim();
  }

  if (cell.t === 'n') {
    // Preserve zero-padded or plain digit formatted strings (e.g. Excel format "000000")
    if (typeof cell.w === 'string') {
      const formatted = cell.w.trim();
      if (/^\d+$/.test(formatted)) {
        return formatted;
      }
    }
    return String(cell.v ?? '').trim();
  }

  if (cell.t === 'b') {
    return String(cell.v);
  }

  if (typeof cell.w === 'string') {
    return cell.w.trim();
  }

  return String(cell.v ?? '').trim();
}

function extractSheetRows(worksheet: XLSX.WorkSheet): string[][] {
  const ref = worksheet['!ref'];
  if (!ref) return [];

  const range = XLSX.utils.decode_range(ref);
  const rows: string[][] = [];

  for (let r = range.s.r; r <= range.e.r; r++) {
    const row: string[] = [];
    for (let c = range.s.c; c <= range.e.c; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      row.push(readCellAsExactString(worksheet[addr] as XLSX.CellObject | undefined));
    }
    rows.push(row);
  }

  return rows;
}

export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  fileSizeBytes: number
): ParseFileResult {
  const ext = getFileExtension(fileName);
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error: `Unsupported file format ".${ext || 'unknown'}". Please upload a .csv, .xlsx, or .xls file.`,
    };
  }

  if (fileSizeBytes === 0 || buffer.byteLength === 0) {
    return {
      ok: false,
      error: 'The uploaded file is empty. Please upload a file containing SKU records.',
    };
  }

  let workbook: XLSX.WorkBook;
  try {
    if (ext === 'csv') {
      let text = new TextDecoder('utf-8').decode(buffer);
      if (text.charCodeAt(0) === 0xfeff) {
        text = text.slice(1);
      }
      if (!text.trim()) {
        return {
          ok: false,
          error: 'The CSV file is empty. Please upload a CSV with SKU ID and SKU Description columns.',
        };
      }
      workbook = XLSX.read(text, {
        type: 'string',
        raw: true,
        cellNF: true,
      });
    } else {
      workbook = XLSX.read(buffer, {
        type: 'array',
        raw: false,
        cellNF: true,
        cellText: true,
      });
    }
  } catch {
    return {
      ok: false,
      error: `Unable to parse "${fileName}". The file appears to be corrupted or is not a valid ${ext.toUpperCase()} file.`,
    };
  }

  if (!workbook.SheetNames.length) {
    return {
      ok: false,
      error: 'No worksheets found in the uploaded file.',
    };
  }

  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  if (!worksheet) {
    return {
      ok: false,
      error: 'The primary worksheet could not be read.',
    };
  }

  const rows = extractSheetRows(worksheet);
  if (rows.length === 0) {
    return {
      ok: false,
      error: 'The uploaded sheet contains no rows.',
    };
  }

  // Locate the first non-empty row as the header row
  const headerRowIndex = rows.findIndex((row) => row.some((cell) => cell.length > 0));
  if (headerRowIndex === -1) {
    return {
      ok: false,
      error: 'The uploaded sheet contains no data or headers.',
    };
  }

  const headers = rows[headerRowIndex];
  const { skuIdIndex, descriptionIndex } = detectColumns(headers);

  if (skuIdIndex === -1) {
    const foundHeaders = headers.filter(Boolean);
    return {
      ok: false,
      error: `Missing required "SKU ID" column (accepted headers: SKU ID, SKU, Item Code, Product Code). ${
        foundHeaders.length > 0
          ? `Detected columns: ${foundHeaders.join(', ')}.`
          : 'No valid header columns were found.'
      }`,
    };
  }

  const warnings: string[] = [];
  if (descriptionIndex === -1) {
    warnings.push(
      'No "SKU Description" column was detected (accepted: SKU Description, Product Description, Description). Descriptions will appear blank.'
    );
  }

  const dataRows = rows.slice(headerRowIndex + 1);
  if (dataRows.length === 0) {
    return {
      ok: false,
      error: 'The file contains a header row but no SKU data rows.',
    };
  }

  // Count SKU occurrences first so every duplicate row knows if it is duplicated
  const rawEntries: Array<{ skuId: string; description: string }> = [];
  let skippedEmptyRows = 0;

  for (const row of dataRows) {
    const rawSku = (row[skuIdIndex] ?? '').trim();
    const rawDesc = descriptionIndex !== -1 ? (row[descriptionIndex] ?? '').trim() : '';

    if (!rawSku && !rawDesc) {
      skippedEmptyRows++;
      continue;
    }

    if (!rawSku) {
      skippedEmptyRows++;
      continue;
    }

    rawEntries.push({ skuId: rawSku, description: rawDesc });
  }

  if (rawEntries.length === 0) {
    return {
      ok: false,
      error: 'No valid SKU IDs were found in the uploaded rows.',
    };
  }

  const totalCounts = new Map<string, number>();
  for (const entry of rawEntries) {
    totalCounts.set(entry.skuId, (totalCounts.get(entry.skuId) ?? 0) + 1);
  }

  const seenCounts = new Map<string, number>();
  const records: SkuRecord[] = new Array(rawEntries.length);
  let duplicateSkuRows = 0;

  for (let i = 0; i < rawEntries.length; i++) {
    const { skuId, description } = rawEntries[i];
    const occ = (seenCounts.get(skuId) ?? 0) + 1;
    seenCounts.set(skuId, occ);
    const isDuplicate = (totalCounts.get(skuId) ?? 0) > 1;
    if (occ > 1) {
      duplicateSkuRows++;
    }

    records[i] = {
      serialNumber: i + 1,
      skuId,
      description,
      isDuplicate,
      occurrenceIndex: occ,
    };
  }

  if (skippedEmptyRows > 0) {
    warnings.push(
      `Skipped ${skippedEmptyRows.toLocaleString()} empty or missing-SKU ${
        skippedEmptyRows === 1 ? 'row' : 'rows'
      }.`
    );
  }

  if (duplicateSkuRows > 0) {
    warnings.push(
      `Found ${duplicateSkuRows.toLocaleString()} duplicate SKU ${
        duplicateSkuRows === 1 ? 'row' : 'rows'
      }. All records were preserved.`
    );
  }

  const fileType = ext.toUpperCase() as FileMetadata['fileType'];
  const metadata: FileMetadata = {
    fileName,
    fileSizeBytes,
    fileType,
    detectedSkuColumn: headers[skuIdIndex] || 'SKU ID',
    detectedDescriptionColumn:
      descriptionIndex !== -1 ? headers[descriptionIndex] || 'SKU Description' : null,
    totalRowsScanned: dataRows.length,
    skippedEmptyRows,
    duplicateSkuRows,
    uniqueSkuCount: totalCounts.size,
  };

  return {
    ok: true,
    records,
    metadata,
    warnings,
  };
}

export async function parseUploadedFile(file: File): Promise<ParseFileResult> {
  try {
    const buffer = await file.arrayBuffer();
    return parseSpreadsheetBuffer(buffer, file.name, file.size);
  } catch {
    return {
      ok: false,
      error: `Failed to read "${file.name}". Please try selecting the file again.`,
    };
  }
}

export const SAMPLE_CSV_CONTENT = [
  'SKU ID,SKU Description',
  '40288759,Tata Salt 1kg',
  '20003060,Aashirvaad Atta 5kg',
  '40357868,Fortune Oil 1L',
  '00481920,Amul Butter 500g',
  '00095124,Maggi Noodles 12-Pack',
  '8901058852,Nescafe Classic Coffee 200g',
  '07129400,Dettol Antiseptic Liquid 500ml',
  '50120499,Colgate MaxFresh Toothpaste 150g',
  '00112233,Surf Excel Easy Wash 1kg',
  '40998877,Red Label Tea 500g',
].join('\n');
