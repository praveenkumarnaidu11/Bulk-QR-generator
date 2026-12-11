import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Printer, QrCode, X } from 'lucide-react';
import type { SkuRecord } from '../types/sku';
import {
  buildSafeQrFilename,
  generateQrDataUrl,
  triggerDataUrlDownload,
} from '../utils/qrGenerator';

interface QrPreviewModalProps {
  record: SkuRecord | null;
  onClose: () => void;
  onQrGenerated?: (skuId: string) => void;
}

export function QrPreviewModal({
  record,
  onClose,
  onQrGenerated,
}: QrPreviewModalProps) {
  const [qrState, setQrState] = useState<{
    skuId: string;
    url: string | null;
    error: string | null;
  } | null>(null);
  const [copiedSku, setCopiedSku] = useState<string | null>(null);
  const onQrGeneratedRef = useRef(onQrGenerated);

  useEffect(() => {
    onQrGeneratedRef.current = onQrGenerated;
  }, [onQrGenerated]);

  useEffect(() => {
    if (!record) return;

    let cancelled = false;
    const targetSku = record.skuId;

    generateQrDataUrl(targetSku, {
      width: 1024,
      margin: 4,
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) {
          setQrState({ skuId: targetSku, url, error: null });
          onQrGeneratedRef.current?.(targetSku);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrState({
            skuId: targetSku,
            url: null,
            error: 'Failed to generate QR code for this SKU ID.',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [record]);

  useEffect(() => {
    if (!record) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [record, onClose]);

  if (!record) return null;

  const isCurrentQr = qrState?.skuId === record.skuId;
  const qrDataUrl = isCurrentQr ? qrState.url : null;
  const renderError = isCurrentQr ? qrState.error : null;
  const copied = copiedSku === record.skuId;

  const handleDownloadPng = async () => {
    const url =
      qrDataUrl ??
      (await generateQrDataUrl(record.skuId, {
        width: 1024,
        margin: 4,
        errorCorrectionLevel: 'M',
      }));
    const fileName = buildSafeQrFilename(record.skuId);
    triggerDataUrlDownload(url, fileName);
    onQrGeneratedRef.current?.(record.skuId);
  };

  const handleCopySku = async () => {
    try {
      await navigator.clipboard.writeText(record.skuId);
      const sku = record.skuId;
      setCopiedSku(sku);
      setTimeout(() => {
        setCopiedSku((prev) => (prev === sku ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <QrCode className="h-5 w-5 text-blue-400" />
            <div>
              <h3 id="qr-modal-title" className="text-sm font-semibold">
                SKU QR Code Preview
              </h3>
              <p className="text-[11px] text-slate-300">
                Record #{record.serialNumber.toLocaleString()}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Printable QR Content */}
        <div id="qr-print-area" className="p-6 text-center">
          <div className="mx-auto flex h-64 w-64 items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
            {renderError ? (
              <p className="text-xs text-rose-600">{renderError}</p>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR Code for SKU ${record.skuId}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="h-48 w-48 animate-pulse rounded-xl bg-slate-100" />
            )}
          </div>

          <div className="mt-5 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Selected SKU ID
            </p>
            <div className="inline-flex max-w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2">
              <span
                data-testid="modal-sku-id"
                className="font-mono text-lg font-bold break-all text-slate-900"
              >
                {record.skuId}
              </span>
              <button
                type="button"
                onClick={handleCopySku}
                title="Copy SKU ID"
                className="shrink-0 rounded-md p-1 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800 cursor-pointer print:hidden"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="pt-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                SKU Description
              </p>
              <p className="mt-0.5 text-sm font-medium text-slate-700">
                {record.description || 'No description provided'}
              </p>
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-4">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={!qrDataUrl}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Download PNG
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={!qrDataUrl}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
