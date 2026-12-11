export interface SkuRecord {
  /** 1-based serial number preserving original import order */
  serialNumber: number;
  /** Exact SKU ID preserved as a string (including leading zeros) */
  skuId: string;
  /** Product / SKU description */
  description: string;
  /** True if this SKU ID appears more than once in the dataset */
  isDuplicate: boolean;
  /** 1-based occurrence count for duplicate SKU IDs (1 for first occurrence, 2 for second, etc.) */
  occurrenceIndex: number;
}

export interface FileMetadata {
  fileName: string;
  fileSizeBytes: number;
  fileType: 'CSV' | 'XLSX' | 'XLS';
  detectedSkuColumn: string;
  detectedDescriptionColumn: string | null;
  totalRowsScanned: number;
  skippedEmptyRows: number;
  duplicateSkuRows: number;
  uniqueSkuCount: number;
}

export type ParseFileResult =
  | {
      ok: true;
      records: SkuRecord[];
      metadata: FileMetadata;
      warnings: string[];
    }
  | {
      ok: false;
      error: string;
    };

export type SortField = 'serialNumber' | 'skuId' | 'description';
export type SortDirection = 'asc' | 'desc';
export type QrStatusFilter = 'all' | 'generated' | 'not_generated';

export interface SortConfig {
  field: SortField;
  direction: SortDirection;
}

export interface BulkExportProgress {
  active: boolean;
  mode: 'zip' | 'pdf' | null;
  completed: number;
  total: number;
  statusText: string;
}
