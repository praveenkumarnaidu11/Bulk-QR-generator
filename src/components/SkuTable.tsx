import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Download,
  QrCode,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { QrStatusFilter, SkuRecord, SortConfig, SortField } from '../types/sku';

interface SkuTableProps {
  records: SkuRecord[];
  totalUploadedCount: number;
  generatedRowCount: number;
  notGeneratedRowCount: number;
  uniqueGeneratedCount: number;
  generatedSkuIds: Set<string>;
  statusFilter: QrStatusFilter;
  onStatusFilterChange: (filter: QrStatusFilter) => void;
  onRequestResetStatus: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortConfig: SortConfig;
  onSortChange: (field: SortField) => void;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onSelectSku: (record: SkuRecord) => void;
  onQuickDownloadPng: (record: SkuRecord) => void;
  selectedSkuSerial: number | null;
}

function getPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  if (current > 3) {
    pages.push('ellipsis');
  }
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (current < total - 2) {
    pages.push('ellipsis');
  }
  pages.push(total);
  return pages;
}

export function SkuTable({
  records,
  totalUploadedCount,
  generatedRowCount,
  notGeneratedRowCount,
  uniqueGeneratedCount,
  generatedSkuIds,
  statusFilter,
  onStatusFilterChange,
  onRequestResetStatus,
  searchQuery,
  onSearchChange,
  sortConfig,
  onSortChange,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onSelectSku,
  onQuickDownloadPng,
  selectedSkuSerial,
}: SkuTableProps) {
  const totalFiltered = records.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFiltered);
  const pageRecords = records.slice(startIndex, endIndex);

  const [jumpDraft, setJumpDraft] = useState<{ page: number; value: string } | null>(
    null
  );
  const jumpInput =
    jumpDraft && jumpDraft.page === safePage ? jumpDraft.value : String(safePage);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(jumpInput, 10);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(1, Math.min(totalPages, parsed));
      setJumpDraft(null);
      onPageChange(clamped);
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortConfig.field !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />;
    }
    return sortConfig.direction === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-blue-600" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-blue-600" />
    );
  };

  const pageNumbers = getPageNumbers(safePage, totalPages);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      {/* Status Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
        <div
          role="group"
          aria-label="Filter SKUs by QR generation status"
          className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1"
        >
          <button
            type="button"
            aria-pressed={statusFilter === 'all'}
            onClick={() => onStatusFilterChange('all')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All SKUs
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
              {totalUploadedCount.toLocaleString()}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={statusFilter === 'generated'}
            onClick={() => onStatusFilterChange('generated')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              statusFilter === 'generated'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-emerald-700'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Generated
            <span
              className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] ${
                statusFilter === 'generated'
                  ? 'bg-emerald-700 text-emerald-50'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {generatedRowCount.toLocaleString()}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={statusFilter === 'not_generated'}
            onClick={() => onStatusFilterChange('not_generated')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              statusFilter === 'not_generated'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Not Generated
            <span
              className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] ${
                statusFilter === 'not_generated'
                  ? 'bg-slate-800 text-slate-100'
                  : 'bg-slate-200/70 text-slate-700'
              }`}
            >
              {notGeneratedRowCount.toLocaleString()}
            </span>
          </button>
        </div>

        <button
          type="button"
          disabled={uniqueGeneratedCount === 0}
          onClick={onRequestResetStatus}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset QR Status
        </button>
      </div>

      {/* Search & Row Count Toolbar */}
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by SKU ID or SKU Description..."
            aria-label="Search SKUs"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span>
            Showing{' '}
            <strong className="font-semibold text-slate-900">
              {totalFiltered === 0 ? 0 : startIndex + 1}–{endIndex}
            </strong>{' '}
            of{' '}
            <strong className="font-semibold text-slate-900">
              {totalFiltered.toLocaleString()}
            </strong>
            {totalFiltered !== totalUploadedCount && (
              <> ({totalUploadedCount.toLocaleString()} total)</>
            )}
          </span>

          <label className="flex items-center gap-1.5">
            <span className="text-slate-500">Rows:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label="Rows per page"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none cursor-pointer"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={250}>250</option>
            </select>
          </label>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <th className="w-24 px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => onSortChange('serialNumber')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer"
                >
                  Serial #
                  {renderSortIcon('serialNumber')}
                </button>
              </th>
              <th className="min-w-[190px] px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => onSortChange('skuId')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer"
                >
                  SKU ID
                  {renderSortIcon('skuId')}
                </button>
              </th>
              <th className="min-w-[220px] px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => onSortChange('description')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer"
                >
                  SKU Description
                  {renderSortIcon('description')}
                </button>
              </th>
              <th className="w-40 px-4 py-3 sm:px-5">Status</th>
              <th className="w-44 px-4 py-3 text-right sm:px-5">QR Action</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 bg-white">
            {pageRecords.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-14 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    {searchQuery
                      ? `No matching SKUs found for "${searchQuery}"`
                      : statusFilter === 'generated'
                        ? 'No SKUs have generated QR codes yet.'
                        : 'All SKUs already have generated QR codes.'}
                  </p>
                  {(searchQuery || statusFilter !== 'all') && (
                    <div className="mt-2 flex items-center justify-center gap-3">
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => onSearchChange('')}
                          className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                        >
                          Clear search
                        </button>
                      )}
                      {statusFilter !== 'all' && (
                        <button
                          type="button"
                          onClick={() => onStatusFilterChange('all')}
                          className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                        >
                          Show All SKUs
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              pageRecords.map((record) => {
                const isSelected = selectedSkuSerial === record.serialNumber;
                const isGenerated = generatedSkuIds.has(record.skuId);

                return (
                  <tr
                    key={`${record.serialNumber}-${record.skuId}`}
                    data-sku-id={record.skuId}
                    data-generated={isGenerated ? 'true' : 'false'}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-blue-50/70'
                        : isGenerated
                          ? 'bg-emerald-50/25 hover:bg-emerald-50/50'
                          : 'hover:bg-slate-50/90'
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 sm:px-5">
                      {record.serialNumber}
                    </td>

                    <td className="px-4 py-3 sm:px-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectSku(record)}
                          title={`Click to generate QR code for SKU ${record.skuId}`}
                          className={`group inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 font-mono text-sm font-semibold transition cursor-pointer ${
                            isGenerated
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-400 hover:bg-emerald-600 hover:text-white'
                              : 'border-blue-100 bg-blue-50/70 text-blue-700 hover:border-blue-300 hover:bg-blue-600 hover:text-white'
                          }`}
                        >
                          {isGenerated ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 transition group-hover:text-white" />
                          ) : (
                            <QrCode className="h-3.5 w-3.5 shrink-0 text-blue-500 transition group-hover:text-white" />
                          )}
                          <span>{record.skuId}</span>
                        </button>

                        {record.isDuplicate && (
                          <span
                            title={`Duplicate SKU ID (occurrence #${record.occurrenceIndex})`}
                            className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800"
                          >
                            Dup #{record.occurrenceIndex}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 text-slate-700 sm:px-5">
                      {record.description ? (
                        <span>{record.description}</span>
                      ) : (
                        <span className="text-slate-400 italic">No description</span>
                      )}
                    </td>

                    <td className="px-4 py-3 sm:px-5">
                      {isGenerated ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          Generated
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                          Not Generated
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right sm:px-5">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectSku(record)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          View QR
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickDownloadPng(record)}
                          title={`Download ${record.skuId}.png`}
                          aria-label={`Download ${record.skuId}.png`}
                          className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalFiltered > 0 && (
        <div className="flex flex-col justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span>
              Page <strong className="text-slate-900">{safePage}</strong> of{' '}
              <strong className="text-slate-900">{totalPages.toLocaleString()}</strong>
            </span>
            {totalPages > 1 && (
              <form onSubmit={handleJumpSubmit} className="inline-flex items-center gap-1.5">
                <span className="text-slate-400">|</span>
                <label htmlFor="jump-page-input" className="text-slate-500">
                  Go to:
                </label>
                <input
                  id="jump-page-input"
                  type="number"
                  min={1}
                  max={totalPages}
                  value={jumpInput}
                  onChange={(e) =>
                    setJumpDraft({ page: safePage, value: e.target.value })
                  }
                  className="w-16 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Go
                </button>
              </form>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() => onPageChange(1)}
              aria-label="First page"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <ChevronsLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() => onPageChange(safePage - 1)}
              aria-label="Previous page"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {pageNumbers.map((item, idx) =>
              item === 'ellipsis' ? (
                <span key={`ellipsis-${idx}`} className="px-2 text-xs text-slate-400">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => onPageChange(item)}
                  className={`min-w-8 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    item === safePage
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item}
                </button>
              )
            )}

            <button
              type="button"
              disabled={safePage === totalPages}
              onClick={() => onPageChange(safePage + 1)}
              aria-label="Next page"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={safePage === totalPages}
              onClick={() => onPageChange(totalPages)}
              aria-label="Last page"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <ChevronsRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
