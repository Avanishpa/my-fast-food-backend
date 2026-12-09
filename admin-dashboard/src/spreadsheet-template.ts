import writeXlsxFile, { type SheetData } from 'write-excel-file/browser'
import type { ImportKind } from './spreadsheet-types'

const templateHeaders: Record<ImportKind, string[]> = {
  products: ['name', 'purchase_price', 'selling_price', 'stock', 'unit'],
  sales: ['product_name', 'quantity', 'payment_method', 'notes'],
  expenses: ['title', 'category', 'expense_type', 'amount', 'expense_date', 'notes'],
}

const sampleRows: Record<ImportKind, (string | number)[][]> = {
  products: [
    ['Aloo Tikki Burger', 35, 80, 25, 'pcs'],
    ['Veg Burger', 45, 100, 30, 'pcs'],
    ['Masala Fries', 25, 60, 35, 'portion'],
    ['Lemon Soda', 15, 40, 30, 'glass'],
  ],
  sales: [
    ['Aloo Tikki Burger', 1, 'cash', 'Sample sale 1'],
    ['Veg Burger', 2, 'upi', 'Sample sale 2'],
    ['Masala Fries', 1, 'card', 'Sample sale 3'],
    ['Lemon Soda', 2, 'credit', 'Sample sale 4'],
  ],
  expenses: [
    ['Shop rent', 'Rent', 'regular', 15000, '2026-12-01', 'Monthly shop rent'],
    ['Electricity bill', 'Utilities', 'regular', 3200, '2026-12-03', 'December electricity bill'],
    ['Mixer repair', 'Maintenance', 'other', 950, '2026-12-07', 'One-time equipment repair'],
    ['Pest control', 'Maintenance', 'other', 1200, '2026-12-09', 'Kitchen pest control service'],
  ],
}

export async function downloadImportTemplate(kind: ImportKind) {
  const data: SheetData = [
    templateHeaders[kind].map((value) => ({ value, fontWeight: 'bold' })),
    ...sampleRows[kind].map((row) => row.map((value) => ({ value }))),
  ]
  const file = await writeXlsxFile(data, { sheet: 'Import template' })
  await file.toFile(`${kind}-import-template.xlsx`)
}
