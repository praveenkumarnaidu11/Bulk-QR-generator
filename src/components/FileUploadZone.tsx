import { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { FileMetadata } from '../types/sku';

interface FileUploadZoneProps {
  isLoading: boolean;
  error: string | null;
  warnings: string[];
  metadata: FileMetadata | null;
  totalRecords: number;
  onFileSelected: (file: File) => void;
  onClear: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function FileUploadZone({
  isLoading,
  error,
  warnings,
  metadata,
  totalRecords,
  onFileSelected,
  onClear,
}: FileUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const openFilePicker = () => {
    inputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const hasData = Boolean(metadata && totalRecords > 0);

  return (
    <section className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        onChange={handleInputChange}
        className="hidden"
        aria-label="Upload SKU CSV or Excel file"
      />

      {!hasData ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed bg-white p-8 text-center shadow-xs transition sm:p-10 ${
            isDragging
              ? 'border-blue-600 bg-blue-50/70'
              : 'border-slate-300 hover:border-blue-400'
          }`}
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <UploadCloud className="h-7 w-7" />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Upload your SKU Inventory File
          </h2>
          <p className="mx-auto mt-1.5 max-w-xl text-sm text-slate-600">
            Drag and drop a <span className="font-medium text-slate-800">.csv</span>,{' '}
            <span className="font-medium text-slate-800">.xlsx</span>, or{' '}
            <span className="font-medium text-slate-800">.xls</span> file here, or browse
            from your computer. Leading zeros and all rows are preserved automatically.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isLoading}
              onClick={openFilePicker}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {isLoading ? 'Reading File...' : 'Choose CSV / Excel File'}
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
            <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
              Expected columns: SKU ID, SKU Description
            </span>
            <span className="rounded-md bg-slate-100 px-2.5 py-1">
              Also detects: SKU, Item Code, Product Description, Description
            </span>
          </div>
        </div>
      ) : (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-col justify-between gap-4 rounded-xl border bg-white p-4 shadow-xs transition sm:flex-row sm:items-center sm:px-5 ${
            isDragging ? 'border-blue-600 bg-blue-50/70' : 'border-slate-200'
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  Loaded {totalRecords.toLocaleString()} SKU{' '}
                  {totalRecords === 1 ? 'record' : 'records'}
                </span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                  {metadata?.fileName}
                </span>
                {metadata && (
                  <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                    {metadata.fileType} • {formatBytes(metadata.fileSizeBytes)}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Detected columns:{' '}
                <span className="font-medium text-slate-700">
                  {metadata?.detectedSkuColumn}
                </span>{' '}
                (SKU ID)
                {metadata?.detectedDescriptionColumn && (
                  <>
                    {' • '}
                    <span className="font-medium text-slate-700">
                      {metadata.detectedDescriptionColumn}
                    </span>{' '}
                    (Description)
                  </>
                )}
                {' • '}Drop a new file anywhere here to replace.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={openFilePicker}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              {isLoading ? 'Loading...' : 'Replace File'}
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={onClear}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-xs transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 shadow-xs"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">File Upload Error</p>
            <p className="mt-0.5 text-rose-700">{error}</p>
          </div>
        </div>
      )}

      {warnings.length > 0 && !error && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <ul className="space-y-0.5">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
