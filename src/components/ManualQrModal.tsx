import { useEffect, useState } from 'react';
import { Check, Copy, Download, Eraser, Printer, QrCode, X } from 'lucide-react';
import {
  buildSafeQrFilename,
  generateQrDataUrl,
  triggerDataUrlDownload,
} from '../utils/qrGenerator';

interface ManualQrModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ManualQrModal({ isOpen, onClose }: ManualQrModalProps) {
  const [inputText, setInputText] = useState('');
  const [qrState, setQrState] = useState<{
    value: string;
    dataUrl: string | null;
    error: string | null;
  } | null>(null);
  const [copiedValue, setCopiedValue] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || inputText.length === 0) return;

    let cancelled = false;
    const exactValue = inputText;

    const timer = setTimeout(() => {
      generateQrDataUrl(exactValue, {
        width: 1024,
        margin: 4,
        errorCorrectionLevel: 'M',
      })
        .then((dataUrl) => {
          if (!cancelled) {
            setQrState({ value: exactValue, dataUrl, error: null });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setQrState({
              value: exactValue,
              dataUrl: null,
              error: 'Unable to generate QR code for the entered content.',
            });
          }
        });
    }, 40);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, inputText]);

  if (!isOpen) return null;

  const hasInput = inputText.length > 0;
  const activeQr = hasInput && qrState?.value === inputText ? qrState : null;
  const qrDataUrl = activeQr?.dataUrl ?? null;
  const error = activeQr?.error ?? null;
  const copied = hasInput && copiedValue === inputText;

  const handleClear = () => {
    setInputText('');
    setQrState(null);
    setCopiedValue(null);
  };

  const handleDownloadPng = async () => {
    if (!hasInput) return;
    const url =
      qrDataUrl ??
      (await generateQrDataUrl(inputText, {
        width: 1024,
        margin: 4,
        errorCorrectionLevel: 'M',
      }));
    const fileName = buildSafeQrFilename(inputText);
    triggerDataUrlDownload(url, fileName);
  };

  const handlePrint = () => {
    if (!qrDataUrl) return;
    window.print();
  };

  const handleCopy = async () => {
    if (!hasInput) return;
    try {
      await navigator.clipboard.writeText(inputText);
      const val = inputText;
      setCopiedValue(val);
      setTimeout(() => {
        setCopiedValue((prev) => (prev === val ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API may be unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-qr-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <QrCode className="h-5 w-5 text-blue-400" />
            <div>
              <h3 id="manual-qr-modal-title" className="text-sm font-semibold">
                Manual QR Generator
              </h3>
              <p className="text-[11px] text-slate-300">
                Instant live QR preview — independent of uploaded SKU stats
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manual QR generator"
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Input & Live Preview */}
        <div className="p-5 sm:p-6">
          <div>
            <label
              htmlFor="manual-qr-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Enter SKU ID, Product Code, or Text
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="manual-qr-input"
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Type anything, e.g. 40288759 or 00481920"
                autoFocus
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleClear}
                disabled={!hasInput}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <Eraser className="h-4 w-4" />
                Clear
              </button>
            </div>
          </div>

          {error && (
            <p className="mt-3 text-xs font-medium text-rose-600" role="alert">
              {error}
            </p>
          )}

          {hasInput ? (
            <div className="mt-5 border-t border-slate-100 pt-5">
              <div id="qr-print-area" className="text-center">
                <div className="mx-auto flex h-56 w-56 items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`Manual QR Code for ${inputText}`}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="h-44 w-44 animate-pulse rounded-xl bg-slate-100" />
                  )}
                </div>

                <div className="mt-4 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Encoded Content
                  </p>
                  <div className="inline-flex max-w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2">
                    <span
                      data-testid="manual-qr-value"
                      className="font-mono text-base font-bold break-all whitespace-pre-wrap text-slate-900"
                    >
                      {inputText}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      title="Copy text"
                      className="shrink-0 rounded-md p-1 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800 cursor-pointer print:hidden"
                    >
                      {copied ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              data-testid="manual-qr-placeholder"
              className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center"
            >
              <QrCode className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-2.5 text-xs font-medium text-slate-500">
                Start typing above to generate a live QR code automatically.
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-4">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={!qrDataUrl}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Download PNG
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={!qrDataUrl}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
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
