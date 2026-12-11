import { Download, PlusSquare, QrCode, RotateCcw, ShieldCheck } from 'lucide-react';
import { SAMPLE_CSV_CONTENT } from '../utils/fileParser';
import { triggerBlobDownload } from '../utils/qrGenerator';

interface HeaderProps {
  hasRecords: boolean;
  onResetAllData: () => void;
  onOpenManualQr: () => void;
}

export function Header({
  hasRecords,
  onResetAllData,
  onOpenManualQr,
}: HeaderProps) {
  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
    triggerBlobDownload(blob, 'sample-skus.csv');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <QrCode className="h-5 w-5 text-blue-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              SKU QR Generator
            </h1>
            <p className="text-xs text-slate-500">
              Bulk Inventory CSV &amp; Excel to Individual QR Codes
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 lg:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" />
            100% Local Processing
          </span>

          <button
            type="button"
            onClick={onOpenManualQr}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 cursor-pointer"
          >
            <PlusSquare className="h-3.5 w-3.5" />
            Manual QR Generator
          </button>

          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            Sample CSV
          </button>

          {hasRecords && (
            <button
              type="button"
              onClick={onResetAllData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 transition hover:border-rose-300 hover:bg-rose-100 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear / Reset
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
