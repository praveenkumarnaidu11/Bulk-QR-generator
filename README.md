# SKU QR Generator

A modern, 100% browser-local inventory dashboard for converting CSV and Excel SKU lists into individual scannable QR codes, bulk ZIP archives, and printable PDF label sheets.

## Features

- **File Upload (`.csv`, `.xlsx`, `.xls`)**: Drag-and-drop or file picker upload processed entirely in the browser (no server upload).
- **Smart Column Detection & Leading-Zero Preservation**: Automatically detects `SKU ID` (`SKU ID`, `SKU`, `Item Code`, `Product Code`, etc.) and `SKU Description` (`SKU Description`, `Product Description`, `Description`, etc.) while keeping SKU IDs as exact strings.
- **Large Dataset Support**: Loads all valid rows (tested with 100, 1,000, and 5,000+ records) with real-time search, multi-column sorting, configurable pagination (`25` / `50` / `100` / `250`), and jump-to-page navigation.
- **Click-to-Generate Unique QR Codes**: Clicking any SKU ID opens a preview modal displaying a crisp, high-contrast QR code encoding **only that exact SKU ID**, with PNG download (`<SKU_ID>.png`), copy-to-clipboard, and print support.
- **Bulk Export**:
  - **Generate All QR Codes (ZIP)**: Creates a ZIP archive of individual PNG QR codes for every uploaded SKU (including collision-safe filenames for duplicate SKUs), with live progress and cancellation.
  - **Download Printable PDF**: Generates a multi-page A4 label grid (`3 × 4` per page) displaying each QR code with its exact SKU ID and description below.

## Tech Stack

- React + Vite + TypeScript
- Tailwind CSS
- SheetJS (`xlsx`)
- `qrcode`
- `jszip` & `jspdf`
- `lucide-react`

## Running Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173/`).

## Scripts

- `npm run dev` — Start the Vite development server
- `npm run build` — Type-check and build production assets into `dist/`
- `npm test` — Run unit and UI integration tests with Vitest
- `npm run lint` — Run `oxlint`
