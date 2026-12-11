import { useEffect } from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';

interface ResetStatusModalProps {
  isOpen: boolean;
  generatedCount: number;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ResetStatusModal({
  isOpen,
  generatedCount,
  onCancel,
  onConfirm,
}: ResetStatusModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-status-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3
              id="reset-status-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Reset QR Generation Status?
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel reset"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 px-5 py-4 text-sm text-slate-600">
          <p>
            This will reset{' '}
            <strong className="font-semibold text-slate-900">
              {generatedCount.toLocaleString()}
            </strong>{' '}
            generated SKU status{generatedCount === 1 ? '' : 'es'} back to{' '}
            <span className="font-medium text-slate-800">Not Generated</span> and
            reset the generation progress to <span className="font-semibold">0%</span>.
          </p>
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Your uploaded SKU inventory table and records will remain intact.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Confirm Reset
          </button>
        </div>
      </div>
    </div>
  );
}
