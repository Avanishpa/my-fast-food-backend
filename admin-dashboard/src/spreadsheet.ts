import readXlsxFile from 'read-excel-file/browser'
import { api, type Product } from './api'
import type { ImportKind, ImportProgress, ImportResult } from './spreadsheet-types'

const requiredHeaders: Record<ImportKind, string[]> = {
  products: ['name', 'selling_price'],
  sales: ['quantity'],
  expenses: ['title', 'amount'],
}

const headerAliases: Record<ImportKind, Record<string, string>> = {
  products: {
    product: 'name',
    product_name: 'name',
    item: 'name',
    item_name: 'name',
    price: 'selling_price',
    sale_price: 'selling_price',
    unit_price: 'selling_price',
    sellingprice: 'selling_price',
    cost: 'purchase_price',
    cost_price: 'purchase_price',
    purchaseprice: 'purchase_price',
    quantity: 'stock',
    qty: 'stock',
    stock_quantity: 'stock',
  },
  sales: {
    id: 'product_id',
    productid: 'product_id',
    item_id: 'product_id',
    product: 'product_name',
    productname: 'product_name',
    item: 'product_name',
    item_name: 'product_name',
    qty: 'quantity',
    units: 'quantity',
    payment: 'payment_method',
    method: 'payment_method',
    mode: 'payment_method',
    remarks: 'notes',
  },
  expenses: {
    expense: 'title',
    description: 'title',
    name: 'title',
    total: 'amount',
    cost: 'amount',
    type: 'expense_type',
    date: 'expense_date',
    transaction_date: 'expense_date',
    remarks: 'notes',
  },
}

export async function importSpreadsheet(
  file: File,
  kind: ImportKind,
  onProgress: (progress: ImportProgress) => void,
): Promise<ImportResult> {
  const sheets = await readXlsxFile(file)
  const rows = sheets[0]?.data
  if (!rows?.length) {
    throw new Error('No worksheet data was found. Use an .xlsx file with a header row.')
  }
  if (rows.length < 2) {
    throw new Error('This template has column headings only. Add at least one actual record on the next row before importing.')
  }

  const headers = rows[0].map((value) =>
    normalizeHeader(value, kind),
  )
  if (headers.some((header) => !header)) {
    throw new Error('Every column in the first row needs a header.')
  }
  if (new Set(headers).size !== headers.length) {
    throw new Error('Column names must be unique.')
  }
  if (
    kind === 'sales' &&
    headers.includes('period') &&
    headers.includes('sales') &&
    headers.includes('net_profit') &&
    !headers.includes('product_id') &&
    !headers.includes('product_name')
  ) {
    throw new Error(
      'This is a report export, not a sales import file. Reports only contain totals; use Sales > Import Excel > Download template and add a product_id or product_name plus quantity for each sale.',
    )
  }
  const missingHeaders = requiredHeaders[kind].filter((header) => !headers.includes(header))
  if (missingHeaders.length) {
    throw new Error(`Missing required columns: ${missingHeaders.join(', ')}.`)
  }
  if (kind === 'sales' && !headers.includes('product_id') && !headers.includes('product_name')) {
    throw new Error('Sales Excel needs a Product ID or Product Name column, plus a Quantity or Qty column.')
  }

  const entries = rows.slice(1)
    .map((cells, index) => ({
      rowNumber: index + 2,
      values: Object.fromEntries(headers.map((header, column) => [header, cells[column] ?? ''])),
    }))
    .filter(({ values }) => Object.values(values).some((value) => String(value ?? '').trim()))
  if (!entries.length) {
    throw new Error('No data rows found below the column headers.')
  }

  const result: ImportResult = { succeeded: 0, failures: [] }
  onProgress({ completed: 0, total: entries.length })
  let productCatalog: Product[] | null = null

  for (const [index, entry] of entries.entries()) {
    const get = (column: string) => entry.values[column]
    const fail = (message: string) => result.failures.push({ row: entry.rowNumber, message })
    let path: string
    let body: Record<string, unknown> | null = null

    if (kind === 'products') {
      const name = text(get('name'))
      const sellingPrice = numberValue(get('selling_price'))
      const purchasePrice = optionalNumber(get('purchase_price'), 0)
      const stock = optionalNumber(get('stock'), 0)
      if (!name) fail('Product name is required.')
      else if (sellingPrice === null || sellingPrice < 0) fail('Selling price must be a non-negative number.')
      else if (purchasePrice === null || purchasePrice < 0) fail('Purchase price must be a non-negative number.')
      else if (stock === null || stock < 0) fail('Stock must be a non-negative number.')
      else {
        body = {
          name,
          purchase_price: purchasePrice,
          selling_price: sellingPrice,
          stock,
          unit: text(get('unit')) || 'pcs',
        }
      }
      path = '/api/products'
    } else if (kind === 'sales') {
      let productId = numberValue(get('product_id'))
      const quantity = numberValue(get('quantity'))
      const paymentMethod = (text(get('payment_method')) || 'cash').toLowerCase()
      let productLookupError = ''
      if (productId === null && text(get('product_name'))) {
        if (productCatalog === null) {
          const response = await api<{ products: Product[] }>('/api/products')
          productCatalog = response.products
        }
        const matchingProducts = productCatalog.filter(
          (product) => product.name.trim().toLowerCase() === text(get('product_name')).toLowerCase(),
        )
        if (matchingProducts.length === 1) productId = Number(matchingProducts[0].id)
        else if (matchingProducts.length === 0) productLookupError = `Product "${text(get('product_name'))}" was not found.`
        else productLookupError = `Product name "${text(get('product_name'))}" is ambiguous; use product_id instead.`
      }
      if (productLookupError) fail(productLookupError)
      else if (productId === null || !Number.isInteger(productId) || productId <= 0) fail('Product ID must be a positive whole number.')
      else if (quantity === null || quantity <= 0) fail('Quantity must be greater than zero.')
      else if (!['cash', 'upi', 'card', 'credit'].includes(paymentMethod)) fail('Payment method must be cash, upi, card, or credit.')
      else {
        body = {
          items: [{ product_id: productId, quantity }],
          payment_method: paymentMethod,
          notes: text(get('notes')),
        }
      }
      path = '/api/sales'
    } else {
      const title = text(get('title'))
      const amount = numberValue(get('amount'))
      const expenseType = (text(get('expense_type')) || 'regular').toLowerCase()
      const expenseDate = dateValue(get('expense_date'))
      if (!title) fail('Expense title is required.')
      else if (amount === null || amount <= 0) fail('Amount must be greater than zero.')
      else if (!['regular', 'other'].includes(expenseType)) fail('Expense type must be regular or other.')
      else if (expenseDate === null) fail('Date must be a valid date (YYYY-MM-DD).')
      else {
        body = {
          title,
          category: text(get('category')) || 'General',
          expense_type: expenseType,
          amount,
          expense_date: expenseDate,
          notes: text(get('notes')),
        }
      }
      path = '/api/expenses'
    }

    if (body) {
      try {
        await api(path, { method: 'POST', body: JSON.stringify(body) })
        result.succeeded += 1
      } catch (error) {
        fail(error instanceof Error ? error.message : 'The API rejected this row.')
      }
    }
    onProgress({ completed: index + 1, total: entries.length })
  }

  return result
}

function text(value: unknown): string {
  return value == null ? '' : String(value).trim()
}

function normalizeHeader(value: unknown, kind: ImportKind): string {
  const header = String(value ?? '')
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return headerAliases[kind][header] ?? header
}

function numberValue(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const normalized = text(value).replace(/^(INR|₹)\s*/i, '').replace(/[,\s]/g, '')
  if (!normalized) return null
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

function optionalNumber(value: unknown, fallback: number): number | null {
  return text(value) === '' ? fallback : numberValue(value)
}

function dateValue(value: unknown): string | null {
  if (value == null || text(value) === '') return currentDate()
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }
  const input = text(value)
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input
  const parsed = new Date(input)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10)
}

function currentDate(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}
