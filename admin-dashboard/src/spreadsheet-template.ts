import writeXlsxFile, { type SheetData } from 'write-excel-file/browser'
import type { ImportKind } from './spreadsheet-types'

const templateHeaders: Record<ImportKind, string[]> = {
  products: ['name', 'purchase_price', 'selling_price', 'stock', 'unit'],
  sales: ['product_id', 'quantity', 'payment_method', 'notes'],
  expenses: ['title', 'category', 'expense_type', 'amount', 'expense_date', 'notes'],
}

export async function downloadImportTemplate(kind: ImportKind) {
  const data: SheetData = [
    templateHeaders[kind].map((value) => ({ value, fontWeight: 'bold' })),
  ]
  const file = await writeXlsxFile(data, { sheet: 'Import template' })
  await file.toFile(`${kind}-import-template.xlsx`)
}
