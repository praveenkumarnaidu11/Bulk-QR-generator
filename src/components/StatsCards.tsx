import { Clock, Package, QrCode } from 'lucide-react';
import type { FileMetadata } from '../types/sku';

interface StatsCardsProps {
  totalSkus: number;
  uniqueSkus: number;
  qrGeneratedCount: number;
  metadata: FileMetadata | null;
}

export function StatsCards({
  totalSkus,
  uniqueSkus,
  qrGeneratedCount,
  metadata,
}: StatsCardsProps) {
  const remainingSkus = Math.max(0, uniqueSkus - qrGeneratedCount);

  return (
    <section
      aria-label="Dashboard statistics"
      className="grid grid-cols-1 gap-4 md:grid-cols-3"
    >
      <div
        data-testid="stat-card"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total SKUs Uploaded
          </span>
          <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
            <Package className="h-4 w-4" />
          </div>
        </div>
        <p
          data-testid="stat-total-skus"
          className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900"
        >
          {totalSkus.toLocaleString()}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {metadata
            ? `${metadata.uniqueSkuCount.toLocaleString()} unique SKU${
                metadata.uniqueSkuCount === 1 ? '' : 's'
              }`
            : 'Upload a CSV or Excel file'}
        </p>
      </div>

      <div
        data-testid="stat-card"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            QR Codes Generated
          </span>
          <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
            <QrCode className="h-4 w-4" />
          </div>
        </div>
        <p
          data-testid="stat-qr-generated"
          className="mt-2.5 text-2xl font-bold tracking-tight text-emerald-700"
        >
          {qrGeneratedCount.toLocaleString()}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Unique uploaded SKUs generated
        </p>
      </div>

      <div
        data-testid="stat-card"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Remaining SKUs
          </span>
          <div className="rounded-lg bg-slate-900 p-2 text-blue-400">
            <Clock className="h-4 w-4" />
          </div>
        </div>
        <p
          data-testid="stat-remaining-skus"
          className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900"
        >
          {remainingSkus.toLocaleString()}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {uniqueSkus > 0
            ? `${remainingSkus.toLocaleString()} pending out of ${uniqueSkus.toLocaleString()} unique`
            : 'No pending SKUs'}
        </p>
      </div>
    </section>
  );
}
