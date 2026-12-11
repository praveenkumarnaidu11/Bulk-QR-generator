import { Archive, FileText, Loader2, X } from 'lucide-react';
import type { BulkExportProgress } from '../types/sku';

interface BulkActionsBarProps {
  totalRecords: number;
  progress: BulkExportProgress;
  exportError: string | null;
  onGenerateZip: () => void;
  onGeneratePdf: () => void;
  onCancel: () => void;
}

export function BulkActionsBar({
  totalRecords,
  progress,
  exportError,
  onGenerateZip,
  onGeneratePdf,
  onCancel,
}: BulkActionsBarProps) {
  const percent =
    progress.total > 0
      ? Math.min(100, Math.round((progress.completed / progress.total) * 100))
      : 0;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Bulk QR Code Export
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Exports unique QR codes for all{' '}
            <span className="font-semibold text-slate-700">
              {totalRecords.toLocaleString()}
            </span>{' '}
            uploaded SKUs (across all pages).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={progress.active || totalRecords === 0}
            onClick={onGenerateZip}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {progress.active && progress.mode === 'zip' ? (
              <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
            ) : (
              <Archive className="h-4 w-4 text-blue-400" />
            )}
            Generate All QR Codes (ZIP)
          </button>

          <button
            type="button"
            disabled={progress.active || totalRecords === 0}
            onClick={onGeneratePdf}
            className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:border-blue-300 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {progress.active && progress.mode === 'pdf' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            Download Printable PDF
          </button>
        </div>
      </div>

      {progress.active && (
        <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-800">{progress.statusText}</span>
            <div className="flex items-center gap-3">
              <span className="font-mono font-semibold text-blue-700">
                {percent}% ({progress.completed.toLocaleString()} /{' '}
                {progress.total.toLocaleString()})
              </span>
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-3 w-3" />
                Cancel
              </button>
            </div>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-blue-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-150"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      )}

      {exportError && (
        <p className="mt-3 text-xs font-medium text-rose-600" role="alert">
          {exportError}
        </p>
      )}
    </section>
  );
}
