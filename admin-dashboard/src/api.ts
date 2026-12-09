const API_URL = (
  import.meta.env.VITE_API_URL ??
  (import.meta.env.DEV ? '' : 'https://my-fast-food-backend.onrender.com')
).replace(/\/$/, '')

export type Admin = {
  id: number
  name: string
  email: string
}

export type Product = {
  id: number
  name: string
  purchase_price: number | string
  selling_price: number | string
  stock: number | string
  unit: string
}

export type Sale = {
  id: number
  total_amount: number | string
  payment_method: string
  sale_date: string
  notes?: string | null
}

export type Expense = {
  id: number
  title: string
  category: string
  expense_type: 'regular' | 'other'
  amount: number | string
  expense_date: string
  notes?: string | null
}

export type Summary = {
  total_sales: number | string
  product_cost: number | string
  regular_expenses: number | string
  other_expenses: number | string
  total_expenses: number | string
  net_profit: number | string
}

export type Report = {
  period: string
  sales: number | string
  product_cost: number | string
  regular_expenses: number | string
  other_expenses: number | string
  total_expenses: number | string
  net_profit: number | string
}

type RequestOptions = Omit<RequestInit, 'headers'> & {
  headers?: Record<string, string>
}

export async function api<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const token = localStorage.getItem('fastfood-admin-token')
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  const payload = (await response.json()) as {
    message?: string
    success?: boolean
  }

  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || `Request failed (${response.status})`)
  }

  return payload as T
}

export const money = (value: number | string) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)

export const dateLabel = (value: string) =>
  new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
