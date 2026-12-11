import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import type { SkuRecord } from '../types/sku';
import { buildSafeQrFilename, generateQrDataUrl } from './qrGenerator';

export interface BulkProgressCallback {
  (completed: number, total: number, statusText: string): void;
}

export interface BulkExportOptions {
  onProgress?: BulkProgressCallback;
  onChunkGenerated?: (skuIds: string[]) => void;
  signal?: AbortSignal;
  chunkSize?: number;
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Export cancelled by user', 'AbortError');
  }
}

function stripDataUrlPrefix(dataUrl: string): string {
  const commaIdx = dataUrl.indexOf(',');
  return commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : dataUrl;
}

/**
 * Generates individual high-contrast PNG QR codes for EVERY uploaded SKU record
 * and packages them into a downloadable ZIP Blob.
 */
export async function generateAllQrZip(
  records: SkuRecord[],
  options: BulkExportOptions = {}
): Promise<Blob> {
  const { onProgress, onChunkGenerated, signal } = options;
  const total = records.length;
  const chunkSize = options.chunkSize ?? Math.max(25, Math.ceil(total / 40));
  const zip = new JSZip();
  const usedFilenames = new Set<string>();
  const base64Cache = new Map<string, string>();
  let pendingChunkSkus: string[] = [];

  onProgress?.(0, total, 'Initializing QR ZIP export...');

  for (let i = 0; i < total; i++) {
    throwIfAborted(signal);
    const record = records[i];

    let base64 = base64Cache.get(record.skuId);
    if (!base64) {
      const dataUrl = await generateQrDataUrl(record.skuId, {
        width: 320,
        margin: 4,
        errorCorrectionLevel: 'M',
      });
      base64 = stripDataUrlPrefix(dataUrl);
      base64Cache.set(record.skuId, base64);
    }

    const fileName = buildSafeQrFilename(record.skuId, usedFilenames);
    zip.file(fileName, base64, { base64: true });
    pendingChunkSkus.push(record.skuId);

    if ((i + 1) % chunkSize === 0 || i + 1 === total) {
      if (pendingChunkSkus.length > 0) {
        onChunkGenerated?.(pendingChunkSkus);
        pendingChunkSkus = [];
      }
      onProgress?.(
        i + 1,
        total,
        `Generated ${(i + 1).toLocaleString()} of ${total.toLocaleString()} QR codes...`
      );
      await yieldToEventLoop();
    }
  }

  throwIfAborted(signal);
  onProgress?.(total, total, 'Compressing ZIP archive...');
  await yieldToEventLoop();

  return zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 5 },
    },
    (meta) => {
      if (signal?.aborted) return;
      onProgress?.(
        total,
        total,
        `Compressing ZIP archive (${Math.round(meta.percent)}%)...`
      );
    }
  );
}

/**
 * Generates a printable A4 multi-page PDF containing QR labels for EVERY uploaded SKU,
 * displaying the exact SKU ID directly below each QR code.
 */
export async function generateAllQrPdf(
  records: SkuRecord[],
  options: BulkExportOptions = {}
): Promise<Blob> {
  const { onProgress, onChunkGenerated, signal } = options;
  const total = records.length;
  const chunkSize = options.chunkSize ?? Math.max(12, Math.ceil(total / 40));
  let pendingChunkSkus: string[] = [];

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm

  const marginX = 12;
  const headerY = 12;
  const gridTop = 20;
  const marginBottom = 12;

  const cols = 3;
  const rows = 4;
  const perPage = cols * rows; // 12 labels per page
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const gapX = 5;
  const gapY = 5;
  const cellW = (pageWidth - marginX * 2 - gapX * (cols - 1)) / cols;
  const cellH = (pageHeight - gridTop - marginBottom - gapY * (rows - 1)) / rows;

  const qrSize = Math.min(cellW - 14, cellH - 20);
  const dataUrlCache = new Map<string, string>();

  const drawPageChrome = (pageNum: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('SKU QR Generator — Printable QR Labels', marginX, headerY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Total SKUs: ${total.toLocaleString()}   |   Page ${pageNum} of ${totalPages}`,
      pageWidth - marginX,
      headerY,
      { align: 'right' }
    );

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, headerY + 2.5, pageWidth - marginX, headerY + 2.5);
  };

  onProgress?.(0, total, 'Initializing printable PDF...');
  drawPageChrome(1);

  for (let i = 0; i < total; i++) {
    throwIfAborted(signal);
    const record = records[i];
    const indexOnPage = i % perPage;
    const pageIndex = Math.floor(i / perPage);

    if (i > 0 && indexOnPage === 0) {
      doc.addPage();
      drawPageChrome(pageIndex + 1);
    }

    const col = indexOnPage % cols;
    const row = Math.floor(indexOnPage / cols);
    const x = marginX + col * (cellW + gapX);
    const y = gridTop + row * (cellH + gapY);

    // Label border card
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(255, 255, 255);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, cellW, cellH, 2, 2, 'FD');

    let dataUrl = dataUrlCache.get(record.skuId);
    if (!dataUrl) {
      dataUrl = await generateQrDataUrl(record.skuId, {
        width: 240,
        margin: 3,
        errorCorrectionLevel: 'M',
      });
      dataUrlCache.set(record.skuId, dataUrl);
    }

    const qrX = x + (cellW - qrSize) / 2;
    const qrY = y + 3.5;
    doc.addImage(dataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
    pendingChunkSkus.push(record.skuId);

    // Exact SKU ID directly below the QR code
    const skuTextY = qrY + qrSize + 5;
    doc.setFont('courier', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const maxSkuTextWidth = cellW - 6;
    const skuLines = doc.splitTextToSize(record.skuId, maxSkuTextWidth) as string[];
    doc.text(skuLines[0] ?? record.skuId, x + cellW / 2, skuTextY, {
      align: 'center',
    });

    // Subtle SKU Description below SKU ID
    if (record.description) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      const descLines = doc.splitTextToSize(record.description, maxSkuTextWidth) as string[];
      const clippedDesc =
        descLines.length > 1
          ? `${descLines[0].slice(0, Math.max(0, descLines[0].length - 1))}…`
          : descLines[0];
      doc.text(clippedDesc, x + cellW / 2, skuTextY + 4.5, {
        align: 'center',
      });
    }

    if ((i + 1) % chunkSize === 0 || i + 1 === total) {
      if (pendingChunkSkus.length > 0) {
        onChunkGenerated?.(pendingChunkSkus);
        pendingChunkSkus = [];
      }
      onProgress?.(
        i + 1,
        total,
        `Building PDF labels (${(i + 1).toLocaleString()} of ${total.toLocaleString()})...`
      );
      await yieldToEventLoop();
    }
  }

  throwIfAborted(signal);
  onProgress?.(total, total, 'Finalizing PDF document...');
  await yieldToEventLoop();

  return doc.output('blob');
}
