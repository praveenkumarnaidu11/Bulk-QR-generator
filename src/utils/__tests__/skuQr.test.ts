import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import * as XLSX from 'xlsx';
import { generateAllQrPdf, generateAllQrZip } from '../bulkExport';
import { parseSpreadsheetBuffer } from '../fileParser';
import { buildSafeQrFilename, generateQrDataUrl } from '../qrGenerator';

function decodeQrFromDataUrl(dataUrl: string): string {
  const base64 = dataUrl.split(',')[1];
  return decodeQrFromPngBuffer(Buffer.from(base64, 'base64'));
}

function decodeQrFromPngBuffer(buf: Buffer): string {
  const png = PNG.sync.read(buf);
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  if (!decoded) {
    throw new Error('Failed to decode QR code from PNG buffer');
  }
  return decoded.data;
}

function toArrayBuffer(buf: Uint8Array | Buffer): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

describe('File parsing, QR generation, and bulk export', () => {
  it('parses a CSV containing 100 SKUs and decodes first, middle, and last QR codes accurately', async () => {
    const lines = ['SKU ID,SKU Description'];
    for (let i = 1; i <= 100; i++) {
      const sku = String(40000000 + i).padStart(10, '0');
      lines.push(`${sku},Product Item ${i}`);
    }
    const csvBytes = new TextEncoder().encode(lines.join('\n'));

    const parsed = parseSpreadsheetBuffer(
      toArrayBuffer(csvBytes),
      'skus-100.csv',
      csvBytes.byteLength
    );

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.records).toHaveLength(100);
    expect(parsed.records[0].skuId).toBe('0040000001');
    expect(parsed.records[49].skuId).toBe('0040000050');
    expect(parsed.records[99].skuId).toBe('0040000100');

    // Verify first, middle, and last QR codes decode to exact SKU IDs
    for (const idx of [0, 49, 99]) {
      const target = parsed.records[idx];
      const qrDataUrl = await generateQrDataUrl(target.skuId, { width: 320 });
      const decoded = decodeQrFromDataUrl(qrDataUrl);
      expect(decoded).toBe(target.skuId);
    }
  });

  it('parses an Excel (.xlsx) file containing 1,000 SKUs with alternate column names and leading zeros', async () => {
    const aoa: Array<Array<string | number>> = [['Item Code', 'Product Description']];
    for (let i = 1; i <= 1000; i++) {
      const sku = i <= 10 ? `000${i}` : `SKU-${10000 + i}`;
      aoa.push([sku, `Inventory Description #${i}`]);
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    // Also test a numeric cell with custom zero-padded format
    ws['A12'] = { t: 'n', v: 42, z: '000000', w: '000042' };
    XLSX.utils.book_append_sheet(wb, ws, 'Inventory');
    const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const parsed = parseSpreadsheetBuffer(
      toArrayBuffer(xlsxBuf),
      'inventory-1000.xlsx',
      xlsxBuf.byteLength
    );

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.records).toHaveLength(1000);
    expect(parsed.metadata.detectedSkuColumn).toBe('Item Code');
    expect(parsed.metadata.detectedDescriptionColumn).toBe('Product Description');
    expect(parsed.records[0].skuId).toBe('0001');
    expect(parsed.records[10].skuId).toBe('000042');
    expect(parsed.records[499].skuId).toBe('SKU-10500');
    expect(parsed.records[999].skuId).toBe('SKU-11000');

    // Decode first, middle, and last from the 1,000-row XLSX
    for (const idx of [0, 10, 499, 999]) {
      const url = await generateQrDataUrl(parsed.records[idx].skuId, { width: 320 });
      expect(decodeQrFromDataUrl(url)).toBe(parsed.records[idx].skuId);
    }
  });

  it('handles 5,000+ SKU records without truncation', () => {
    const lines = ['SKU,Description'];
    for (let i = 1; i <= 5000; i++) {
      lines.push(`00${100000 + i},Item ${i}`);
    }
    const bytes = new TextEncoder().encode(lines.join('\n'));
    const parsed = parseSpreadsheetBuffer(
      toArrayBuffer(bytes),
      'large-5000.csv',
      bytes.byteLength
    );

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.records).toHaveLength(5000);
    expect(parsed.records[4999].skuId).toBe('00105000');
  });

  it('preserves duplicate SKU IDs and skips empty rows with clear warnings', () => {
    const csv = [
      'SKU ID,SKU Description',
      '0040288759,Tata Salt 1kg',
      ',Missing SKU Row',
      '   ,   ',
      '0040288759,Tata Salt 1kg (Warehouse B)',
      '20003060,Aashirvaad Atta 5kg',
    ].join('\n');
    const bytes = new TextEncoder().encode(csv);

    const parsed = parseSpreadsheetBuffer(
      toArrayBuffer(bytes),
      'duplicates.csv',
      bytes.byteLength
    );

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.records).toHaveLength(3);
    expect(parsed.records[0].isDuplicate).toBe(true);
    expect(parsed.records[0].occurrenceIndex).toBe(1);
    expect(parsed.records[1].isDuplicate).toBe(true);
    expect(parsed.records[1].occurrenceIndex).toBe(2);
    expect(parsed.records[2].isDuplicate).toBe(false);
    expect(parsed.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('rejects invalid file extensions, empty files, corrupted files, and missing SKU columns', () => {
    const txtBytes = new TextEncoder().encode('hello');
    const badExt = parseSpreadsheetBuffer(
      toArrayBuffer(txtBytes),
      'notes.txt',
      txtBytes.byteLength
    );
    expect(badExt.ok).toBe(false);

    const emptyFile = parseSpreadsheetBuffer(new ArrayBuffer(0), 'empty.csv', 0);
    expect(emptyFile.ok).toBe(false);

    const corruptXlsx = new TextEncoder().encode('not-a-real-zip-xlsx');
    const corruptRes = parseSpreadsheetBuffer(
      toArrayBuffer(corruptXlsx),
      'corrupt.xlsx',
      corruptXlsx.byteLength
    );
    expect(corruptRes.ok).toBe(false);

    const wrongCols = new TextEncoder().encode('Product Price,Stock Qty\n100,5');
    const missingColRes = parseSpreadsheetBuffer(
      toArrayBuffer(wrongCols),
      'wrong-columns.csv',
      wrongCols.byteLength
    );
    expect(missingColRes.ok).toBe(false);
    if (!missingColRes.ok) {
      expect(missingColRes.error).toContain('SKU ID');
      expect(missingColRes.error).toContain('Product Price');
    }
  });

  it('generates a complete ZIP of all QR codes (including duplicates) with scannable PNGs', async () => {
    const csv = [
      'SKU ID,SKU Description',
      '0040288759,Tata Salt 1kg',
      '20003060,Aashirvaad Atta 5kg',
      '0040288759,Tata Salt 1kg Duplicate',
      '40357868,Fortune Oil 1L',
    ].join('\n');
    const bytes = new TextEncoder().encode(csv);
    const parsed = parseSpreadsheetBuffer(toArrayBuffer(bytes), 'test.csv', bytes.byteLength);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const zipBlob = await generateAllQrZip(parsed.records);
    const zipBuffer = await zipBlob.arrayBuffer();
    const zip = await JSZip.loadAsync(zipBuffer);

    const fileNames = Object.keys(zip.files).filter((name) => !zip.files[name].dir);
    expect(fileNames).toHaveLength(4);
    expect(fileNames).toContain('0040288759.png');
    expect(fileNames).toContain('0040288759_2.png');
    expect(fileNames).toContain('20003060.png');
    expect(fileNames).toContain('40357868.png');

    for (const [name, expectedSku] of [
      ['0040288759.png', '0040288759'],
      ['0040288759_2.png', '0040288759'],
      ['20003060.png', '20003060'],
      ['40357868.png', '40357868'],
    ]) {
      const pngBytes = await zip.files[name].async('nodebuffer');
      expect(decodeQrFromPngBuffer(pngBytes)).toBe(expectedSku);
    }
  });

  it('generates a multi-page printable PDF for 30 SKUs', async () => {
    const lines = ['SKU ID,SKU Description'];
    for (let i = 1; i <= 30; i++) {
      lines.push(`00900${i},Item Description ${i}`);
    }
    const bytes = new TextEncoder().encode(lines.join('\n'));
    const parsed = parseSpreadsheetBuffer(toArrayBuffer(bytes), 'pdf30.csv', bytes.byteLength);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const pdfBlob = await generateAllQrPdf(parsed.records);
    const pdfBytes = new Uint8Array(await pdfBlob.arrayBuffer());
    const header = new TextDecoder().decode(pdfBytes.slice(0, 5));
    expect(header).toBe('%PDF-');
    expect(pdfBytes.byteLength).toBeGreaterThan(5000);
  });

  it('parses an Excel 97-2003 (.xls) file with leading zeros', () => {
    const aoa = [
      ['SKU', 'Description'],
      ['00112233', 'Legacy XLS Item 1'],
      ['00998877', 'Legacy XLS Item 2'],
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const xlsBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xls' }) as Buffer;

    const parsed = parseSpreadsheetBuffer(
      toArrayBuffer(xlsBuf),
      'legacy-inventory.xls',
      xlsBuf.byteLength
    );

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.metadata.fileType).toBe('XLS');
    expect(parsed.records).toHaveLength(2);
    expect(parsed.records[0].skuId).toBe('00112233');
    expect(parsed.records[1].skuId).toBe('00998877');
  });

  it('sanitizes unsafe filename characters cleanly', () => {
    expect(buildSafeQrFilename('SKU/001:A*B')).toBe('SKU_001_A_B.png');
  });
});
