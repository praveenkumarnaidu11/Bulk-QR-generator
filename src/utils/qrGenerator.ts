import QRCode from 'qrcode';

export interface QrRenderOptions {
  width?: number;
  margin?: number;
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
}

/**
 * Generates a scannable PNG data URL containing ONLY the exact SKU ID string,
 * rendered as black modules on a crisp white background.
 */
export async function generateQrDataUrl(
  skuId: string,
  options: QrRenderOptions = {}
): Promise<string> {
  const { width = 512, margin = 4, errorCorrectionLevel = 'M' } = options;

  return QRCode.toDataURL(skuId, {
    type: 'image/png',
    width,
    margin,
    errorCorrectionLevel,
    color: {
      dark: '#000000ff',
      light: '#ffffffff',
    },
  });
}

/**
 * Sanitizes a SKU ID into a safe filename without altering the underlying SKU ID
 * encoded inside the QR code.
 */
export function buildSafeQrFilename(
  skuId: string,
  usedFilenames?: Set<string>
): string {
  const cleaned = skuId
    .replace(/[\\/:*?"<>|\r\n\t]/g, '_')
    .trim();
  const base = cleaned.length > 0 ? cleaned : 'sku';

  if (!usedFilenames) {
    return `${base}.png`;
  }

  let candidate = `${base}.png`;
  if (!usedFilenames.has(candidate)) {
    usedFilenames.add(candidate);
    return candidate;
  }

  let suffix = 2;
  while (usedFilenames.has(`${base}_${suffix}.png`)) {
    suffix++;
  }
  candidate = `${base}_${suffix}.png`;
  usedFilenames.add(candidate);
  return candidate;
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function triggerDataUrlDownload(dataUrl: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
