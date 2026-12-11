// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import App from '../../App';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function decodeQrFromDataUrl(dataUrl: string): string {
  const base64 = dataUrl.split(',')[1];
  const png = PNG.sync.read(Buffer.from(base64, 'base64'));
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  if (!decoded) {
    throw new Error('Failed to decode QR code from data URL');
  }
  return decoded.data;
}

function makeTestFile(
  content: Uint8Array | string,
  name: string,
  mimeType: string
): File {
  const bytes =
    typeof content === 'string' ? new TextEncoder().encode(content) : content;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const file = new File([copy.buffer], name, { type: mimeType });
  if (typeof file.arrayBuffer !== 'function') {
    Object.defineProperty(file, 'arrayBuffer', {
      value: async () => copy.buffer,
    });
  }
  return file;
}

async function uploadFileViaInput(container: HTMLElement, file: File): Promise<void> {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  expect(input).toBeTruthy();
  await act(async () => {
    Object.defineProperty(input, 'files', {
      value: [file],
      configurable: true,
    });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 20));
  });
}

async function waitForSelector(
  container: HTMLElement,
  selector: string,
  timeoutMs = 2000
): Promise<HTMLElement> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const el = container.querySelector(selector) as HTMLElement | null;
    if (el) return el;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 15));
    });
  }
  throw new Error(`Timed out waiting for selector: ${selector}`);
}

async function waitForCondition(
  fn: () => boolean,
  timeoutMs = 2000,
  description = 'condition'
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (fn()) return;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 15));
    });
  }
  throw new Error(`Timed out waiting for: ${description}`);
}

function setInputValue(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function findButtonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const btn = Array.from(container.querySelectorAll('button')).find((b) =>
    b.textContent?.includes(text)
  );
  if (!btn) {
    throw new Error(`Button containing "${text}" not found`);
  }
  return btn;
}

describe('App full UI integration tests', () => {
  let container: HTMLDivElement;
  let root: Root;
  const createdBlobs: Blob[] = [];

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    createdBlobs.length = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      if (obj instanceof Blob) createdBlobs.push(obj);
      return 'blob:mock-url';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.spyOn(window, 'print').mockImplementation(() => {});
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('auto-generates manual QR codes on typing without Generate button, supports clear/download/print, and displays exactly 3 dashboard cards without QR Generation Progress section', async () => {
    await act(async () => {
      root.render(<App />);
    });

    // Verify exactly 3 dashboard statistic cards & no duplicate QR Generation Progress section
    const statCards = container.querySelectorAll('[data-testid="stat-card"]');
    expect(statCards).toHaveLength(3);
    expect(statCards[0].textContent).toContain('Total SKUs Uploaded');
    expect(statCards[1].textContent).toContain('QR Codes Generated');
    expect(statCards[2].textContent).toContain('Remaining SKUs');
    expect(container.textContent).not.toContain('QR Generation Progress');
    expect(container.textContent).not.toContain('Filtered Records');

    // Open Manual QR Generator before uploading any file
    await act(async () => {
      findButtonByText(container, 'Manual QR Generator').click();
    });

    const input = (await waitForSelector(
      container,
      '#manual-qr-input'
    )) as HTMLInputElement;

    // Ensure there is NO Generate QR Code button
    const generateBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Generate QR Code')
    );
    expect(generateBtn).toBeUndefined();

    // Initially empty -> placeholder shown, no QR img
    expect(
      container.querySelector('[data-testid="manual-qr-placeholder"]')
    ).toBeTruthy();
    expect(container.querySelector('#qr-print-area img')).toBeNull();

    // 1. Type 40288759 -> QR appears automatically
    await act(async () => {
      setInputValue(input, '40288759');
    });
    const img1 = (await waitForSelector(
      container,
      '#qr-print-area img'
    )) as HTMLImageElement;
    expect(decodeQrFromDataUrl(img1.src)).toBe('40288759');
    expect(
      container.querySelector('[data-testid="manual-qr-value"]')?.textContent
    ).toBe('40288759');

    // 2. Edit input to 00481920 -> QR updates automatically with leading zeros preserved
    await act(async () => {
      setInputValue(input, '00481920');
    });
    await waitForCondition(() => {
      const currentImg = container.querySelector(
        '#qr-print-area img'
      ) as HTMLImageElement | null;
      return Boolean(currentImg && decodeQrFromDataUrl(currentImg.src) === '00481920');
    }, 2000, 'manual QR update to 00481920');

    // 3. Download & Print manual QR
    await act(async () => {
      findButtonByText(container, 'Download PNG').click();
      findButtonByText(container, 'Print').click();
    });
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
    expect(window.print).toHaveBeenCalledTimes(1);

    // 4. Clear button hides QR and shows placeholder
    await act(async () => {
      findButtonByText(container, 'Clear').click();
    });
    expect(input.value).toBe('');
    expect(container.querySelector('#qr-print-area img')).toBeNull();
    expect(
      container.querySelector('[data-testid="manual-qr-placeholder"]')
    ).toBeTruthy();

    // Type again, then erase to empty -> hides QR
    await act(async () => {
      setInputValue(input, 'ABC 123!');
    });
    await waitForCondition(() => {
      const currentImg = container.querySelector(
        '#qr-print-area img'
      ) as HTMLImageElement | null;
      return Boolean(currentImg && decodeQrFromDataUrl(currentImg.src) === 'ABC 123!');
    }, 2000, 'manual QR update to ABC 123!');
    await act(async () => {
      setInputValue(input, '');
    });
    expect(container.querySelector('#qr-print-area img')).toBeNull();

    // Uploaded SKU statistics remain unaffected
    expect(
      container.querySelector('[data-testid="stat-total-skus"]')?.textContent
    ).toBe('0');
    expect(
      container.querySelector('[data-testid="stat-qr-generated"]')?.textContent
    ).toBe('0');
    expect(
      container.querySelector('[data-testid="stat-remaining-skus"]')?.textContent
    ).toBe('0');
  });

  it('tracks per-SKU green status, remaining SKUs, filters, reset confirmation, bulk updates, and file info below dashboard', async () => {
    await act(async () => {
      root.render(<App />);
    });

    // 1. Upload 100 SKUs
    const csvLines = ['SKU ID,SKU Description'];
    for (let i = 1; i <= 100; i++) {
      csvLines.push(`${String(40000000 + i).padStart(10, '0')},CSV Product ${i}`);
    }
    await uploadFileViaInput(
      container,
      makeTestFile(csvLines.join('\n'), 'skus-100.csv', 'text/csv')
    );

    expect(container.textContent).toContain('Loaded 100 SKU records');
    expect(container.textContent).toContain('skus-100.csv');
    expect(container.textContent).toContain('CSV •');
    expect(container.textContent).not.toContain('QR Generation Progress');
    expect(
      container.querySelector('[data-testid="stat-total-skus"]')?.textContent
    ).toBe('100');
    expect(
      container.querySelector('[data-testid="stat-qr-generated"]')?.textContent
    ).toBe('0');
    expect(
      container.querySelector('[data-testid="stat-remaining-skus"]')?.textContent
    ).toBe('100');

    // 2. Generate QR for first SKU (0040000001)
    const sku1Btn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '0040000001'
    )!;
    await act(async () => {
      sku1Btn.click();
    });
    const modalImg1 = (await waitForSelector(
      container,
      '#qr-print-area img'
    )) as HTMLImageElement;
    expect(decodeQrFromDataUrl(modalImg1.src)).toBe('0040000001');

    // Close modal and verify ONLY 0040000001 turned green
    await act(async () => {
      (
        container.querySelector('button[aria-label="Close modal"]') as HTMLButtonElement
      ).click();
    });

    const row1 = container.querySelector('tr[data-sku-id="0040000001"]')!;
    const row2 = container.querySelector('tr[data-sku-id="0040000002"]')!;
    expect(row1.getAttribute('data-generated')).toBe('true');
    expect(row1.textContent).toContain('Generated');
    expect(row2.getAttribute('data-generated')).toBe('false');
    expect(row2.textContent).toContain('Not Generated');
    expect(
      container.querySelector('[data-testid="stat-qr-generated"]')?.textContent
    ).toBe('1');
    expect(
      container.querySelector('[data-testid="stat-remaining-skus"]')?.textContent
    ).toBe('99');

    // 3. Generate QR for second SKU (0040000002)
    const sku2Btn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '0040000002'
    )!;
    await act(async () => {
      sku2Btn.click();
    });
    await waitForSelector(container, '#qr-print-area img');
    await act(async () => {
      (
        container.querySelector('button[aria-label="Close modal"]') as HTMLButtonElement
      ).click();
    });

    expect(
      container.querySelector('[data-testid="stat-qr-generated"]')?.textContent
    ).toBe('2');
    expect(
      container.querySelector('[data-testid="stat-remaining-skus"]')?.textContent
    ).toBe('98');

    // 4. Click first SKU again -> preview opens, unique counter stays 2
    await act(async () => {
      sku1Btn.click();
    });
    const modalImg1Again = (await waitForSelector(
      container,
      '#qr-print-area img'
    )) as HTMLImageElement;
    expect(decodeQrFromDataUrl(modalImg1Again.src)).toBe('0040000001');
    expect(
      container.querySelector('[data-testid="stat-qr-generated"]')?.textContent
    ).toBe('2');
    await act(async () => {
      (
        container.querySelector('button[aria-label="Close modal"]') as HTMLButtonElement
      ).click();
    });

    // 5. Failure does NOT mark SKU generated
    const qrSpy = vi
      .spyOn(QRCode, 'toDataURL')
      .mockRejectedValueOnce(new Error('Simulated QR failure'));
    await act(async () => {
      Array.from(container.querySelectorAll('button'))
        .find((b) => b.textContent?.trim() === '0040000003')!
        .click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 25));
    });
    expect(
      container
        .querySelector('tr[data-sku-id="0040000003"]')
        ?.getAttribute('data-generated')
    ).toBe('false');
    expect(
      container.querySelector('[data-testid="stat-qr-generated"]')?.textContent
    ).toBe('2');
    qrSpy.mockRestore();
    await act(async () => {
      (
        container.querySelector('button[aria-label="Close modal"]') as HTMLButtonElement
      ).click();
    });

    // 6. Test Generated, Not Generated, and All SKUs filters + search
    const filterGroup = container.querySelector(
      '[aria-label="Filter SKUs by QR generation status"]'
    ) as HTMLElement;
    await act(async () => {
      findButtonByText(filterGroup, 'Generated').click();
    });
    expect(container.textContent).toContain('Showing 1–2 of 2 (100 total)');

    await act(async () => {
      findButtonByText(filterGroup, 'Not Generated').click();
    });
    expect(container.textContent).toContain('Showing 1–50 of 98 (100 total)');

    const searchInput = container.querySelector(
      'input[aria-label="Search SKUs"]'
    ) as HTMLInputElement;
    await act(async () => {
      setInputValue(searchInput, '0040000001');
    });
    expect(container.textContent).toContain('No matching SKUs found');

    await act(async () => {
      setInputValue(searchInput, '');
      findButtonByText(filterGroup, 'All SKUs').click();
    });
    expect(container.textContent).toContain('Showing 1–50 of 100');

    // 7. Manual QR Generator while file is loaded must NOT change uploaded SKU statistics
    await act(async () => {
      findButtonByText(container, 'Manual QR Generator').click();
    });
    const manualInput = (await waitForSelector(
      container,
      '#manual-qr-input'
    )) as HTMLInputElement;
    await act(async () => {
      setInputValue(manualInput, '0040000003');
    });
    await waitForSelector(container, '#qr-print-area img');
    await act(async () => {
      (
        container.querySelector(
          'button[aria-label="Close manual QR generator"]'
        ) as HTMLButtonElement
      ).click();
    });
    expect(
      container.querySelector('[data-testid="stat-qr-generated"]')?.textContent
    ).toBe('2');
    expect(
      container.querySelector('[data-testid="stat-remaining-skus"]')?.textContent
    ).toBe('98');

    // 8. Bulk ZIP export updates counter to 100 and remaining to 0
    await act(async () => {
      findButtonByText(container, 'Generate All QR Codes (ZIP)').click();
    });
    for (let t = 0; t < 300; t++) {
      if (createdBlobs.length >= 1) break;
      await act(async () => {
        await new Promise((r) => setTimeout(r, 50));
      });
    }
    expect(createdBlobs.length).toBeGreaterThanOrEqual(1);
    expect(
      container.querySelector('[data-testid="stat-qr-generated"]')?.textContent
    ).toBe('100');
    expect(
      container.querySelector('[data-testid="stat-remaining-skus"]')?.textContent
    ).toBe('0');

    // 9. Reset QR Status keeps uploaded SKUs intact
    await act(async () => {
      findButtonByText(container, 'Reset QR Status').click();
    });
    await waitForSelector(container, '#reset-status-modal-title');
    await act(async () => {
      findButtonByText(container, 'Confirm Reset').click();
    });
    expect(
      container.querySelector('[data-testid="stat-qr-generated"]')?.textContent
    ).toBe('0');
    expect(
      container.querySelector('[data-testid="stat-remaining-skus"]')?.textContent
    ).toBe('100');
    expect(container.textContent).toContain('Loaded 100 SKU records');
    expect(
      container
        .querySelector('tr[data-sku-id="0040000001"]')
        ?.getAttribute('data-generated')
    ).toBe('false');

    // 10. Upload replacement Excel file resets status cleanly
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['SKU ID', 'SKU Description'],
      ['009001', 'New Replacement Item 1'],
      ['009002', 'New Replacement Item 2'],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const xlsxBytes = new Uint8Array(
      XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
    );
    await uploadFileViaInput(
      container,
      makeTestFile(
        xlsxBytes,
        'replacement.xlsx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      )
    );
    expect(container.textContent).toContain('Loaded 2 SKU records');
    expect(
      container.querySelector('[data-testid="stat-qr-generated"]')?.textContent
    ).toBe('0');
    expect(
      container.querySelector('[data-testid="stat-remaining-skus"]')?.textContent
    ).toBe('2');
  }, 45000);
});
