import { useCallback, useMemo, useRef, useState } from 'react';
import { BulkActionsBar } from './components/BulkActionsBar';
import { FileUploadZone } from './components/FileUploadZone';
import { Header } from './components/Header';
import { ManualQrModal } from './components/ManualQrModal';
import { QrPreviewModal } from './components/QrPreviewModal';
import { ResetStatusModal } from './components/ResetStatusModal';
import { SkuTable } from './components/SkuTable';
import { StatsCards } from './components/StatsCards';
import type {
  BulkExportProgress,
  FileMetadata,
  QrStatusFilter,
  SkuRecord,
  SortConfig,
  SortField,
} from './types/sku';
import { generateAllQrPdf, generateAllQrZip } from './utils/bulkExport';
import { parseUploadedFile } from './utils/fileParser';
import {
  buildSafeQrFilename,
  generateQrDataUrl,
  triggerBlobDownload,
  triggerDataUrlDownload,
} from './utils/qrGenerator';

const INITIAL_PROGRESS: BulkExportProgress = {
  active: false,
  mode: null,
  completed: 0,
  total: 0,
  statusText: '',
};

export function App() {
  const [records, setRecords] = useState<SkuRecord[]>([]);
  const [metadata, setMetadata] = useState<FileMetadata | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);

  const [generatedSkuIds, setGeneratedSkuIds] = useState<Set<string>>(() => new Set());
  const [statusFilter, setStatusFilter] = useState<QrStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    field: 'serialNumber',
    direction: 'asc',
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [selectedRecord, setSelectedRecord] = useState<SkuRecord | null>(null);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const [bulkProgress, setBulkProgress] = useState<BulkExportProgress>(INITIAL_PROGRESS);
  const [exportError, setExportError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const markSkuGenerated = useCallback((skuId: string) => {
    setGeneratedSkuIds((prev) => {
      if (prev.has(skuId)) return prev;
      const next = new Set(prev);
      next.add(skuId);
      return next;
    });
  }, []);

  const markSkusGeneratedBatch = useCallback((skuIds: string[]) => {
    setGeneratedSkuIds((prev) => {
      let hasNew = false;
      for (const id of skuIds) {
        if (!prev.has(id)) {
          hasNew = true;
          break;
        }
      }
      if (!hasNew) return prev;
      const next = new Set(prev);
      for (const id of skuIds) {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleFileSelected = async (file: File) => {
    setIsParsingFile(true);
    setUploadError(null);
    setExportError(null);

    const result = await parseUploadedFile(file);
    setIsParsingFile(false);

    if (!result.ok) {
      setUploadError(result.error);
      return;
    }

    setRecords(result.records);
    setMetadata(result.metadata);
    setWarnings(result.warnings);
    setGeneratedSkuIds(new Set());
    setStatusFilter('all');
    setSelectedRecord(null);
    setSearchQuery('');
    setSortConfig({ field: 'serialNumber', direction: 'asc' });
    setCurrentPage(1);
  };

  const handleResetAllData = () => {
    abortControllerRef.current?.abort();
    setRecords([]);
    setMetadata(null);
    setWarnings([]);
    setUploadError(null);
    setExportError(null);
    setGeneratedSkuIds(new Set());
    setStatusFilter('all');
    setSelectedRecord(null);
    setSearchQuery('');
    setSortConfig({ field: 'serialNumber', direction: 'asc' });
    setCurrentPage(1);
    setBulkProgress(INITIAL_PROGRESS);
  };

  const handleConfirmResetStatus = () => {
    setGeneratedSkuIds(new Set());
    setIsResetConfirmOpen(false);
    setCurrentPage(1);
  };

  const { generatedRowCount, notGeneratedRowCount } = useMemo(() => {
    let generated = 0;
    for (const r of records) {
      if (generatedSkuIds.has(r.skuId)) {
        generated++;
      }
    }
    return {
      generatedRowCount: generated,
      notGeneratedRowCount: records.length - generated,
    };
  }, [records, generatedSkuIds]);

  const filteredAndSortedRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = records.filter((r) => {
      if (statusFilter === 'generated' && !generatedSkuIds.has(r.skuId)) {
        return false;
      }
      if (statusFilter === 'not_generated' && generatedSkuIds.has(r.skuId)) {
        return false;
      }
      if (!query) return true;
      return (
        r.skuId.toLowerCase().includes(query) ||
        r.description.toLowerCase().includes(query)
      );
    });

    if (sortConfig.field === 'serialNumber' && sortConfig.direction === 'asc') {
      return filtered;
    }

    const sorted = [...filtered];
    const dir = sortConfig.direction === 'asc' ? 1 : -1;

    sorted.sort((a, b) => {
      if (sortConfig.field === 'serialNumber') {
        return (a.serialNumber - b.serialNumber) * dir;
      }
      if (sortConfig.field === 'skuId') {
        const cmp = a.skuId.localeCompare(b.skuId, undefined, {
          numeric: true,
          sensitivity: 'base',
        });
        return cmp !== 0 ? cmp * dir : a.serialNumber - b.serialNumber;
      }
      const cmp = a.description.localeCompare(b.description, undefined, {
        sensitivity: 'base',
      });
      return cmp !== 0 ? cmp * dir : a.serialNumber - b.serialNumber;
    });

    return sorted;
  }, [records, statusFilter, generatedSkuIds, searchQuery, sortConfig]);

  const handleStatusFilterChange = (filter: QrStatusFilter) => {
    setStatusFilter(filter);
    setCurrentPage(1);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  };

  const handleSortChange = (field: SortField) => {
    setSortConfig((prev) => {
      if (prev.field === field) {
        return {
          field,
          direction: prev.direction === 'asc' ? 'desc' : 'asc',
        };
      }
      return { field, direction: 'asc' };
    });
    setCurrentPage(1);
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1);
  };

  const handleSelectSku = (record: SkuRecord) => {
    setIsManualModalOpen(false);
    setSelectedRecord(record);
  };

  const handleOpenManualModal = () => {
    setSelectedRecord(null);
    setIsManualModalOpen(true);
  };

  const handleQuickDownloadPng = async (record: SkuRecord) => {
    try {
      const dataUrl = await generateQrDataUrl(record.skuId, {
        width: 1024,
        margin: 4,
        errorCorrectionLevel: 'M',
      });
      triggerDataUrlDownload(dataUrl, buildSafeQrFilename(record.skuId));
      markSkuGenerated(record.skuId);
    } catch {
      setExportError(`Failed to generate PNG QR code for SKU ${record.skuId}.`);
    }
  };

  const handleBulkExport = async (mode: 'zip' | 'pdf') => {
    if (records.length === 0 || bulkProgress.active) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setExportError(null);
    setBulkProgress({
      active: true,
      mode,
      completed: 0,
      total: records.length,
      statusText:
        mode === 'zip' ? 'Preparing QR ZIP export...' : 'Preparing printable PDF...',
    });

    try {
      const baseName =
        metadata?.fileName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_') ||
        'sku';

      if (mode === 'zip') {
        const blob = await generateAllQrZip(records, {
          signal: controller.signal,
          onChunkGenerated: markSkusGeneratedBatch,
          onProgress: (completed, total, statusText) => {
            setBulkProgress({
              active: true,
              mode: 'zip',
              completed,
              total,
              statusText,
            });
          },
        });
        triggerBlobDownload(blob, `${baseName}-qr-codes.zip`);
      } else {
        const blob = await generateAllQrPdf(records, {
          signal: controller.signal,
          onChunkGenerated: markSkusGeneratedBatch,
          onProgress: (completed, total, statusText) => {
            setBulkProgress({
              active: true,
              mode: 'pdf',
              completed,
              total,
              statusText,
            });
          },
        });
        triggerBlobDownload(blob, `${baseName}-qr-labels.pdf`);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // User cancelled export
      } else {
        setExportError(
          err instanceof Error
            ? `Bulk export failed: ${err.message}`
            : 'Bulk export failed unexpectedly.'
        );
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setBulkProgress(INITIAL_PROGRESS);
    }
  };

  const handleCancelExport = () => {
    abortControllerRef.current?.abort();
  };

  const uniqueSkuTotal = metadata?.uniqueSkuCount ?? 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        hasRecords={records.length > 0}
        onResetAllData={handleResetAllData}
        onOpenManualQr={handleOpenManualModal}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <StatsCards
          totalSkus={records.length}
          uniqueSkus={uniqueSkuTotal}
          qrGeneratedCount={generatedSkuIds.size}
          metadata={metadata}
        />

        <FileUploadZone
          isLoading={isParsingFile}
          error={uploadError}
          warnings={warnings}
          metadata={metadata}
          totalRecords={records.length}
          onFileSelected={handleFileSelected}
          onClear={handleResetAllData}
        />

        {records.length > 0 && (
          <>
            <BulkActionsBar
              totalRecords={records.length}
              progress={bulkProgress}
              exportError={exportError}
              onGenerateZip={() => handleBulkExport('zip')}
              onGeneratePdf={() => handleBulkExport('pdf')}
              onCancel={handleCancelExport}
            />

            <SkuTable
              records={filteredAndSortedRecords}
              totalUploadedCount={records.length}
              generatedRowCount={generatedRowCount}
              notGeneratedRowCount={notGeneratedRowCount}
              uniqueGeneratedCount={generatedSkuIds.size}
              generatedSkuIds={generatedSkuIds}
              statusFilter={statusFilter}
              onStatusFilterChange={handleStatusFilterChange}
              onRequestResetStatus={() => setIsResetConfirmOpen(true)}
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              sortConfig={sortConfig}
              onSortChange={handleSortChange}
              currentPage={currentPage}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={handlePageSizeChange}
              onSelectSku={handleSelectSku}
              onQuickDownloadPng={handleQuickDownloadPng}
              selectedSkuSerial={selectedRecord?.serialNumber ?? null}
            />
          </>
        )}
      </main>

      <QrPreviewModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onQrGenerated={markSkuGenerated}
      />

      <ManualQrModal
        isOpen={isManualModalOpen}
        onClose={() => setIsManualModalOpen(false)}
      />

      <ResetStatusModal
        isOpen={isResetConfirmOpen}
        generatedCount={generatedSkuIds.size}
        onCancel={() => setIsResetConfirmOpen(false)}
        onConfirm={handleConfirmResetStatus}
      />
    </div>
  );
}

export default App;
