import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  Boxes,
  CalendarDays,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  CreditCard,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  PackagePlus,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Upload,
  Wallet,
  X,
} from 'lucide-react'
import { api, dateLabel, money, type Admin, type Expense, type Product, type Report, type Sale, type Summary } from './api'
import ImportDialog from './ImportDialog'
import type { ImportKind, ImportProgress, ImportResult } from './spreadsheet-types'

type Page = 'Overview' | 'Products' | 'Sales' | 'Expenses' | 'Reports'
type Period = 'daily' | 'weekly' | 'monthly' | 'yearly'

const navigation: { name: Page; icon: typeof LayoutDashboard }[] = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Products', icon: Boxes },
  { name: 'Sales', icon: ShoppingBag },
  { name: 'Expenses', icon: ReceiptText },
  { name: 'Reports', icon: BarChart3 },
]

const emptySummary: Summary = {
  total_sales: 0,
  product_cost: 0,
  regular_expenses: 0,
  other_expenses: 0,
  total_expenses: 0,
  net_profit: 0,
}

const AnalyticsChart = lazy(() => import('./AnalyticsChart'))

function storedAdmin(): Admin | null {
  try {
    const saved = localStorage.getItem('fastfood-admin')
    return saved ? (JSON.parse(saved) as Admin) : null
  } catch {
    return null
  }
}

function App() {
  const [admin, setAdmin] = useState<Admin | null>(storedAdmin)
  const [page, setPage] = useState<Page>('Overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('fastfood-admin-token')))
  const [loginError, setLoginError] = useState('')
  const [dataError, setDataError] = useState('')
  const [summary, setSummary] = useState<Summary>(emptySummary)
  const [products, setProducts] = useState<Product[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [period, setPeriod] = useState<Period>('daily')
  const [dialog, setDialog] = useState<'product' | 'expense' | 'sale' | null>(null)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [importKind, setImportKind] = useState<ImportKind | null>(null)
  const [importBusy, setImportBusy] = useState(false)
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null)
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const [importError, setImportError] = useState('')
  const [exportError, setExportError] = useState('')

  const loadData = useCallback(async (selectedPeriod: Period = period) => {
    setDataError('')
    try {
      const [summaryResult, reportsResult, productsResult, salesResult, expensesResult] =
        await Promise.all([
          api<{ summary: Summary }>('/api/dashboard/summary'),
          api<{ reports: Report[] }>(`/api/dashboard/reports?period=${selectedPeriod}`),
          api<{ products: Product[] }>('/api/products'),
          api<{ sales: Sale[] }>('/api/sales'),
          api<{ expenses: Expense[] }>('/api/expenses'),
        ])
      setSummary(summaryResult.summary)
      setReports(reportsResult.reports)
      setProducts(productsResult.products)
      setSales(salesResult.sales)
      setExpenses(expensesResult.expenses)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load dashboard data'
      setDataError(message)
      if (/token|login|access denied/i.test(message)) {
        localStorage.removeItem('fastfood-admin-token')
        localStorage.removeItem('fastfood-admin')
        setAdmin(null)
      }
    } finally {
      setLoading(false)
    }
  }, [period])

  useEffect(() => {
    if (admin && localStorage.getItem('fastfood-admin-token')) void loadData()
    else setLoading(false)
  }, [admin, loadData])

  const refresh = async () => loadData()

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setLoginError('')
    const form = new FormData(event.currentTarget)
    try {
      const result = await api<{ token: string; admin: Admin }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: form.get('email'),
          password: form.get('password'),
        }),
      })
      localStorage.setItem('fastfood-admin-token', result.token)
      localStorage.setItem('fastfood-admin', JSON.stringify(result.admin))
      setLoading(true)
      setAdmin(result.admin)
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'Unable to sign in')
    } finally {
      setBusy(false)
    }
  }

  const signOut = () => {
    localStorage.removeItem('fastfood-admin-token')
    localStorage.removeItem('fastfood-admin')
    setAdmin(null)
    setPage('Overview')
  }

  const changePeriod = (value: Period) => {
    setPeriod(value)
    setExportError('')
  }

  const openImport = (kind: ImportKind) => {
    setImportKind(kind)
    setImportProgress(null)
    setImportResult(null)
    setImportError('')
  }

  const closeImport = () => {
    if (importBusy) return
    setImportKind(null)
    setImportProgress(null)
    setImportResult(null)
    setImportError('')
  }

  const handleImport = async (file: File) => {
    if (!importKind) return
    setImportBusy(true)
    setImportResult(null)
    setImportError('')
    try {
      const { importSpreadsheet } = await import('./spreadsheet')
      const result = await importSpreadsheet(file, importKind, setImportProgress)
      setImportResult(result)
      if (result.succeeded > 0) await refresh()
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Unable to import this workbook.')
    } finally {
      setImportBusy(false)
    }
  }

  const exportExcel = async () => {
    setExportError('')
    try {
      const { downloadReportExcel } = await import('./report-export')
      await downloadReportExcel(reports, period)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Unable to create the Excel report.')
    }
  }

  const exportPdf = async () => {
    setExportError('')
    try {
      const { downloadReportPdf } = await import('./report-export')
      downloadReportPdf(reports, period)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Unable to create the PDF report.')
    }
  }

  const saveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    const form = new FormData(event.currentTarget)
    const product = {
      name: String(form.get('name')),
      purchase_price: Number(form.get('purchase_price')),
      selling_price: Number(form.get('selling_price')),
      stock: Number(form.get('stock')),
      unit: String(form.get('unit')),
    }
    try {
      await api(editingProduct ? `/api/products/${editingProduct.id}` : '/api/products', {
        method: editingProduct ? 'PUT' : 'POST',
        body: JSON.stringify(product),
      })
      setDialog(null)
      setEditingProduct(null)
      await refresh()
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Unable to save product')
    } finally {
      setBusy(false)
    }
  }

  const saveExpense = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    const form = new FormData(event.currentTarget)
    const expense = {
      title: String(form.get('title')),
      category: String(form.get('category')),
      expense_type: String(form.get('expense_type')),
      amount: Number(form.get('amount')),
      expense_date: String(form.get('expense_date')),
      notes: String(form.get('notes')),
    }
    try {
      await api(editingExpense ? `/api/expenses/${editingExpense.id}` : '/api/expenses', {
        method: editingExpense ? 'PUT' : 'POST',
        body: JSON.stringify(expense),
      })
      setDialog(null)
      setEditingExpense(null)
      await refresh()
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Unable to save expense')
    } finally {
      setBusy(false)
    }
  }

  const saveSale = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    const form = new FormData(event.currentTarget)
    const productId = Number(form.get('product_id'))
    const quantity = Number(form.get('quantity'))
    try {
      await api('/api/sales', {
        method: 'POST',
        body: JSON.stringify({
          items: [{ product_id: productId, quantity }],
          payment_method: String(form.get('payment_method')),
          notes: String(form.get('notes')),
        }),
      })
      setDialog(null)
      await refresh()
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Unable to record sale')
    } finally {
      setBusy(false)
    }
  }

  const removeProduct = async (product: Product) => {
    if (!window.confirm(`Delete ${product.name}?`)) return
    try {
      await api(`/api/products/${product.id}`, { method: 'DELETE' })
      await refresh()
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Unable to delete product')
    }
  }

  const removeExpense = async (expense: Expense) => {
    if (!window.confirm(`Delete ${expense.title}?`)) return
    try {
      await api(`/api/expenses/${expense.id}`, { method: 'DELETE' })
      await refresh()
    } catch (error) {
      setDataError(error instanceof Error ? error.message : 'Unable to delete expense')
    }
  }

  if (!admin) return <LoginScreen onSubmit={handleLogin} error={loginError} busy={busy} />

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(search.toLowerCase()),
  )
  const filteredExpenses = expenses.filter((expense) =>
    `${expense.title} ${expense.category}`.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
      {sidebarOpen && <button className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[258px] flex-col bg-[#101d2e] text-white transition-transform duration-200 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-[84px] items-center gap-3 px-7">
          <Brand />
          <button className="ml-auto rounded-lg p-2 text-slate-300 lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar"><X size={18} /></button>
        </div>
        <div className="mx-5 mt-5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-3">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.15em] text-slate-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Your workspace</div>
          <p className="mt-2 text-sm font-medium">Main Restaurant</p>
        </div>
        <div className="px-7 pb-3 pt-9 text-[10px] font-bold uppercase tracking-[.17em] text-slate-500">Workspace</div>
        <nav className="space-y-1 px-4">
          {navigation.map(({ name, icon: Icon }) => (
            <button key={name} onClick={() => { setPage(name); setSidebarOpen(false); setSearch('') }} className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-[13px] font-medium transition ${page === name ? 'bg-orange-400 text-slate-950 shadow-lg shadow-orange-950/20' : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'}`}>
              <Icon size={17} strokeWidth={2} /><span>{name}</span>
              {name === 'Products' && <span className={`ml-auto rounded-md px-2 py-0.5 text-[10px] ${page === name ? 'bg-black/10 text-slate-800' : 'bg-white/10 text-slate-300'}`}>{products.length}</span>}
            </button>
          ))}
        </nav>
        <div className="mt-auto border-t border-white/[0.08] p-4">
          <div className="flex items-center gap-3 rounded-xl p-2">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#31445a] text-xs font-semibold text-orange-200">{admin.name.slice(0, 1).toUpperCase()}</div>
            <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{admin.name}</p><p className="truncate text-[10px] text-slate-400">Administrator</p></div>
            <button onClick={signOut} title="Sign out" className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"><LogOut size={15} /></button>
          </div>
        </div>
      </aside>

      <main className="min-h-screen lg:ml-[258px]">
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-md sm:px-8 lg:px-10">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open menu"><Menu size={19} /></button>
            <div><div className="flex items-center gap-2 text-xs text-slate-400"><span>Workspace</span><span>/</span><span className="font-medium text-slate-600">{page}</span></div><h1 className="mt-1 text-[17px] font-bold tracking-tight">{page === 'Overview' ? 'Dashboard overview' : page}</h1></div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 sm:flex"><CalendarDays size={14} /><span>{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date())}</span></div>
            <button onClick={() => void refresh()} className="relative rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50" title="Refresh data"><Bell size={17} /><span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-orange-400" /></button>
            <div className="hidden h-8 w-px bg-slate-200 sm:block" />
            <div className="hidden text-right sm:block"><p className="text-xs font-semibold">{admin.name}</p><p className="mt-0.5 text-[10px] text-slate-400">Store manager</p></div>
            <div className="grid h-9 w-9 place-items-center rounded-full bg-orange-100 text-xs font-bold text-orange-700">{admin.name.slice(0, 1).toUpperCase()}</div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] px-5 pb-12 pt-7 sm:px-8 lg:px-10">
          {dataError && <div role="alert" className="mb-5 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{dataError}</span><button onClick={() => setDataError('')} aria-label="Dismiss error"><X size={16} /></button></div>}
          {loading ? <LoadingState /> : (
            <>
              {page === 'Overview' && <Overview summary={summary} reports={reports} sales={sales} products={products} period={period} onNavigate={setPage} />}
              {page === 'Products' && <ProductsPage products={filteredProducts} search={search} setSearch={setSearch} onAdd={() => { setEditingProduct(null); setDialog('product') }} onImport={() => openImport('products')} onEdit={(product) => { setEditingProduct(product); setDialog('product') }} onDelete={removeProduct} />}
              {page === 'Sales' && <SalesPage sales={sales} onAdd={() => setDialog('sale')} onImport={() => openImport('sales')} />}
              {page === 'Expenses' && <ExpensesPage expenses={filteredExpenses} search={search} setSearch={setSearch} onAdd={() => { setEditingExpense(null); setDialog('expense') }} onImport={() => openImport('expenses')} onEdit={(expense) => { setEditingExpense(expense); setDialog('expense') }} onDelete={removeExpense} />}
              {page === 'Reports' && <ReportsPage reports={reports} period={period} onPeriodChange={changePeriod} onExcelExport={exportExcel} onPdfExport={exportPdf} exportError={exportError} />}
            </>
          )}
        </div>
      </main>

      {dialog && <Modal title={dialog === 'product' ? editingProduct ? 'Edit product' : 'Add a product' : dialog === 'expense' ? editingExpense ? 'Edit expense' : 'Add an expense' : 'Record a sale'} onClose={() => { setDialog(null); setEditingProduct(null); setEditingExpense(null) }}>
        {dialog === 'product' && <ProductForm product={editingProduct} busy={busy} onCancel={() => { setDialog(null); setEditingProduct(null) }} onSubmit={saveProduct} />}
        {dialog === 'expense' && <ExpenseForm expense={editingExpense} busy={busy} onCancel={() => { setDialog(null); setEditingExpense(null) }} onSubmit={saveExpense} />}
        {dialog === 'sale' && <SaleForm products={products.filter((product) => Number(product.stock) > 0)} busy={busy} onCancel={() => setDialog(null)} onSubmit={saveSale} />}
      </Modal>}
      {importKind && <ImportDialog kind={importKind} busy={importBusy} progress={importProgress} result={importResult} error={importError} onClose={closeImport} onImport={handleImport} />}
    </div>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="relative grid h-11 w-11 shrink-0 place-items-center rounded-[15px] bg-gradient-to-br from-amber-300 via-orange-400 to-orange-500 shadow-lg shadow-orange-950/25 ring-1 ring-white/15">
        <span className="text-[16px] font-black leading-none tracking-[-.11em] text-[#17283c]">AS</span>
        <span className="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full bg-white/90" />
      </div>
      <div className="min-w-0">
        <p className="whitespace-nowrap text-[14px] font-extrabold uppercase tracking-[.055em] text-white"><span className="text-orange-300">AS</span> Fast Food</p>
        <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[.16em] text-slate-400">Restaurant Admin</p>
      </div>
    </div>
  )
}

function LoginScreen({ onSubmit, error, busy }: { onSubmit: (event: FormEvent<HTMLFormElement>) => void; error: string; busy: boolean }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#101d2e] px-4 py-12">
      <div className="absolute -left-36 -top-32 h-[440px] w-[440px] rounded-full bg-orange-400/10 blur-[100px]" />
      <div className="absolute -bottom-48 -right-20 h-[480px] w-[480px] rounded-full bg-cyan-400/[0.08] blur-[110px]" />
      <div className="relative grid w-full max-w-[950px] overflow-hidden rounded-[26px] bg-white shadow-2xl shadow-black/30 md:grid-cols-[1fr_1.05fr]">
        <div className="relative hidden min-h-[570px] flex-col justify-between overflow-hidden bg-[#17283c] p-10 text-white md:flex">
          <div className="absolute -right-20 top-28 h-72 w-72 rounded-full border border-white/[0.07]" /><div className="absolute -right-8 top-40 h-48 w-48 rounded-full border border-white/[0.07]" />
          <div className="relative"><Brand /></div>
          <div className="relative">
            <div className="mb-7 grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.08] text-orange-300"><TrendingUp size={26} /></div>
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[.2em] text-orange-300">Your business, in focus</p>
            <h1 className="max-w-sm text-[35px] font-semibold leading-[1.15] tracking-tight">A better view of your restaurant.</h1>
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-400">Sales, stock, and expenses — all in one calm, clear workspace.</p>
          </div>
          <p className="relative text-[11px] text-slate-500">Simple tools for a great service.</p>
        </div>
        <div className="px-7 py-10 sm:px-12 md:px-11 md:py-14">
          <div className="mb-8 md:hidden"><Brand /></div>
          <div className="mb-9 md:mb-12"><p className="text-xs font-semibold uppercase tracking-[.18em] text-orange-600">Welcome back</p><h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">Sign in to your account</h2><p className="mt-2 text-sm text-slate-500">Enter your admin credentials to continue.</p></div>
          <form onSubmit={onSubmit} className="space-y-5">
            <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Email address</span><input name="email" type="email" autoComplete="username" required placeholder="admin@restaurant.com" className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10" /></label>
            <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Password</span><input name="password" type="password" autoComplete="current-password" required placeholder="Enter your password" className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-400/10" /></label>
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-xs text-red-700">{error}</p>}
            <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#17283c] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#213952] disabled:cursor-wait disabled:opacity-70">{busy ? 'Signing in…' : 'Sign in'} {!busy && <ArrowRight size={16} />}</button>
          </form>
          <p className="mt-8 text-center text-xs text-slate-400">Secure access for authorized restaurant administrators.</p>
        </div>
      </div>
    </div>
  )
}

function LoadingState() {
  return <div className="space-y-6"><div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl bg-slate-200/70" />)}</div><div className="h-80 animate-pulse rounded-2xl bg-slate-200/70" /></div>
}

function Overview({ summary, reports, sales, products, period, onNavigate }: { summary: Summary; reports: Report[]; sales: Sale[]; products: Product[]; period: Period; onNavigate: (page: Page) => void }) {
  const chartData = useMemo(() => reports.slice(0, 7).reverse().map((report) => ({
    label: period === 'daily' ? report.period.slice(5) : report.period,
    sales: Number(report.sales),
    profit: Number(report.net_profit),
  })), [period, reports])
  const lowStock = products.filter((product) => Number(product.stock) <= 5).length
  const cards = [
    { title: "Today's sales", value: money(summary.total_sales), change: 'Live from your sales', icon: CircleDollarSign, tone: 'orange', detail: 'REVENUE' },
    { title: 'Net profit', value: money(summary.net_profit), change: 'After costs & expenses', icon: TrendingUp, tone: 'green', detail: 'TODAY' },
    { title: 'Total expenses', value: money(summary.total_expenses), change: 'Including product cost', icon: Wallet, tone: 'purple', detail: 'TODAY' },
    { title: 'Products in stock', value: products.length.toLocaleString('en-IN'), change: lowStock ? `${lowStock} running low` : 'Stock levels look good', icon: Boxes, tone: 'blue', detail: 'CATALOG' },
  ]
  return (
    <div className="space-y-7">
      <div className="relative overflow-hidden rounded-2xl bg-[#17283c] px-6 py-6 text-white sm:px-8 sm:py-7">
        <div className="absolute -right-6 -top-32 h-72 w-72 rounded-full border border-white/[0.07]" /><div className="absolute right-12 -top-24 h-52 w-52 rounded-full border border-white/[0.07]" />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center"><div><p className="flex items-center gap-2 text-xs font-medium text-slate-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> LIVE BUSINESS SNAPSHOT</p><h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-[27px]">A fresh look at your day.</h2><p className="mt-2 text-sm text-slate-400">Your restaurant is ready for another great service.</p></div><button onClick={() => onNavigate('Reports')} className="flex w-fit items-center gap-2 rounded-lg border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold hover:bg-white/[0.12]">View reports <ArrowRight size={14} /></button></div>
      </div>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ title, value, change, icon: Icon, tone, detail }) => (
          <div key={title} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/[0.02]">
            <div className="flex items-start justify-between"><div className={`grid h-10 w-10 place-items-center rounded-xl ${tone === 'orange' ? 'bg-orange-50 text-orange-600' : tone === 'green' ? 'bg-emerald-50 text-emerald-600' : tone === 'purple' ? 'bg-violet-50 text-violet-600' : 'bg-sky-50 text-sky-600'}`}><Icon size={18} /></div><span className="rounded-md bg-slate-50 px-2 py-1 text-[9px] font-bold tracking-wider text-slate-400">{detail}</span></div>
            <p className="mt-5 text-xs font-medium text-slate-500">{title}</p><p className="mt-1 text-[25px] font-bold tracking-tight text-slate-900">{value}</p><p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400"><span className={`h-1.5 w-1.5 rounded-full ${title === 'Products in stock' && lowStock ? 'bg-amber-400' : 'bg-emerald-400'}`} />{change}</p>
          </div>
        ))}
      </section>
      <section className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/[0.02] sm:p-6">
          <div className="mb-6 flex items-start justify-between"><div><p className="text-sm font-bold">Sales & profit</p><p className="mt-1 text-xs text-slate-400">A quick look at your recent performance</p></div><button onClick={() => onNavigate('Reports')} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-50"><MoreHorizontal size={19} /></button></div>
          {chartData.length ? <div className="h-[250px] w-full"><Suspense fallback={<div className="h-full animate-pulse rounded-xl bg-slate-50" />}><AnalyticsChart data={chartData} /></Suspense></div> : <EmptyState title="No sales data yet" text="Your daily sales trend will appear here once transactions are recorded." />}
          <div className="mt-4 flex gap-5 border-t border-slate-100 pt-4"><Legend color="bg-orange-400" label="Sales" /><Legend color="bg-emerald-400" label="Net profit" /></div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/[0.02] sm:p-6">
          <div className="flex items-start justify-between"><div><p className="text-sm font-bold">Quick actions</p><p className="mt-1 text-xs text-slate-400">Keep your shop moving</p></div><div className="grid h-8 w-8 place-items-center rounded-lg bg-orange-50 text-orange-600"><Activity size={16} /></div></div>
          <div className="mt-5 space-y-2.5">
            <QuickAction icon={PackagePlus} title="Add a product" subtitle="Update your menu & stock" onClick={() => onNavigate('Products')} />
            <QuickAction icon={CreditCard} title="Record a sale" subtitle="Add a new transaction" onClick={() => onNavigate('Sales')} />
            <QuickAction icon={ReceiptText} title="Log an expense" subtitle="Track your operating costs" onClick={() => onNavigate('Expenses')} />
          </div>
          <div className="mt-5 rounded-xl bg-[#fff8f1] p-3.5"><div className="flex items-start gap-3"><div className="mt-0.5 text-orange-500"><Clock3 size={15} /></div><div><p className="text-xs font-semibold text-slate-700">Good to know</p><p className="mt-1 text-[11px] leading-5 text-slate-500">{lowStock ? `${lowStock} product${lowStock > 1 ? 's are' : ' is'} running low on stock.` : 'Your inventory looks healthy. Keep it fresh!'}</p></div></div></div>
        </div>
      </section>
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.02]">
        <div className="flex items-center justify-between px-5 py-5 sm:px-6"><div><p className="text-sm font-bold">Recent transactions</p><p className="mt-1 text-xs text-slate-400">Your latest sales at a glance</p></div><button onClick={() => onNavigate('Sales')} className="flex items-center gap-1.5 text-xs font-semibold text-orange-600 hover:text-orange-700">All sales <ArrowRight size={14} /></button></div>
        <SalesTable sales={sales.slice(0, 5)} />
      </section>
    </div>
  )
}

function ProductsPage({ products, search, setSearch, onAdd, onImport, onEdit, onDelete }: { products: Product[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onImport: () => void; onEdit: (product: Product) => void; onDelete: (product: Product) => void }) {
  return <div className="space-y-5"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-medium text-slate-400">Manage your menu, prices and inventory.</p><p className="mt-2 text-2xl font-bold tracking-tight">{products.length} <span className="text-base font-medium text-slate-400">products</span></p></div><div className="flex flex-wrap gap-2"><button onClick={onImport} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Upload size={15} /> Import Excel</button><button onClick={onAdd} className="flex items-center justify-center gap-2 rounded-xl bg-[#17283c] px-4 py-3 text-xs font-semibold text-white hover:bg-[#243c55]"><Plus size={16} /> Add product</button></div></div>
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 sm:max-w-sm"><Search size={16} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products..." className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400" /></div>
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"><TableFrame headers={['Product', 'Purchase price', 'Selling price', 'Stock', 'Status', '']}><>{products.map((product) => { const stock = Number(product.stock); return <tr key={product.id} className="border-t border-slate-100 hover:bg-slate-50/60"><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-orange-50 text-orange-600"><ShoppingBag size={16} /></div><div><p className="text-xs font-semibold">{product.name}</p><p className="mt-1 text-[10px] text-slate-400">SKU #{product.id}</p></div></div></td><td className="px-5 py-4 text-xs text-slate-600">{money(product.purchase_price)}</td><td className="px-5 py-4 text-xs font-semibold text-slate-800">{money(product.selling_price)}</td><td className="px-5 py-4 text-xs text-slate-600">{stock} {product.unit}</td><td className="px-5 py-4"><StatusPill tone={stock <= 5 ? 'amber' : 'green'}>{stock <= 5 ? 'Low stock' : 'In stock'}</StatusPill></td><td className="px-5 py-4"><div className="flex items-center justify-end gap-1"><button onClick={() => onEdit(product)} title="Edit product" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil size={14} /></button><button onClick={() => onDelete(product)} title="Delete product" className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={14} /></button></div></td></tr> })}</></TableFrame>{!products.length && <EmptyState title="No products found" text="Add a product to get your menu started." />}</div>
  </div>
}

function SalesPage({ sales, onAdd, onImport }: { sales: Sale[]; onAdd: () => void; onImport: () => void }) {
  const total = sales.reduce((sum, sale) => sum + Number(sale.total_amount), 0)
  return <div className="space-y-5"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-medium text-slate-400">Every order in one place.</p><p className="mt-2 text-2xl font-bold tracking-tight">{sales.length} <span className="text-base font-medium text-slate-400">transactions</span></p></div><div className="flex flex-wrap gap-2"><button onClick={onImport} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Upload size={15} /> Import Excel</button><button onClick={onAdd} className="flex items-center justify-center gap-2 rounded-xl bg-[#17283c] px-4 py-3 text-xs font-semibold text-white hover:bg-[#243c55]"><Plus size={16} /> Record a sale</button></div></div>
    <div className="grid gap-4 sm:grid-cols-2"><SmallStat icon={ShoppingBag} label="Total transactions" value={sales.length.toLocaleString('en-IN')} tone="orange" /><SmallStat icon={CircleDollarSign} label="Sales recorded" value={money(total)} tone="green" /></div>
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"><div className="px-5 py-5"><h2 className="text-sm font-bold">All sales</h2><p className="mt-1 text-xs text-slate-400">Latest transactions appear first</p></div><SalesTable sales={sales} /></div>
  </div>
}

function SalesTable({ sales }: { sales: Sale[] }) {
  return <TableFrame headers={['Transaction', 'Date', 'Payment method', 'Notes', 'Amount']}><>{sales.map((sale) => <tr key={sale.id} className="border-t border-slate-100 hover:bg-slate-50/60"><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-50 text-emerald-600"><ReceiptText size={16} /></div><div><p className="text-xs font-semibold">Sale #{sale.id}</p><p className="mt-1 text-[10px] text-slate-400">Completed</p></div></div></td><td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{dateLabel(sale.sale_date)}</td><td className="px-5 py-4"><span className="rounded-md bg-slate-100 px-2.5 py-1.5 text-[10px] font-medium capitalize text-slate-600">{sale.payment_method || 'cash'}</span></td><td className="max-w-[180px] truncate px-5 py-4 text-xs text-slate-500">{sale.notes || '—'}</td><td className="whitespace-nowrap px-5 py-4 text-right text-xs font-bold text-slate-800">{money(sale.total_amount)}</td></tr>)}</></TableFrame>
}

function ExpensesPage({ expenses, search, setSearch, onAdd, onImport, onEdit, onDelete }: { expenses: Expense[]; search: string; setSearch: (value: string) => void; onAdd: () => void; onImport: () => void; onEdit: (expense: Expense) => void; onDelete: (expense: Expense) => void }) {
  const total = expenses.reduce((sum, expense) => sum + Number(expense.amount), 0)
  return <div className="space-y-5"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-medium text-slate-400">Keep operating costs organized and up to date.</p><p className="mt-2 text-2xl font-bold tracking-tight">{money(total)} <span className="text-base font-medium text-slate-400">total expenses</span></p></div><div className="flex flex-wrap gap-2"><button onClick={onImport} className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Upload size={15} /> Import Excel</button><button onClick={onAdd} className="flex items-center justify-center gap-2 rounded-xl bg-[#17283c] px-4 py-3 text-xs font-semibold text-white hover:bg-[#243c55]"><Plus size={16} /> Add expense</button></div></div>
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 sm:max-w-sm"><Search size={16} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search expenses..." className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400" /></div>
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"><TableFrame headers={['Expense', 'Category', 'Type', 'Date', 'Amount', '']}><>{expenses.map((expense) => <tr key={expense.id} className="border-t border-slate-100 hover:bg-slate-50/60"><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-violet-50 text-violet-600"><ReceiptText size={16} /></div><div><p className="text-xs font-semibold">{expense.title}</p><p className="mt-1 max-w-[180px] truncate text-[10px] text-slate-400">{expense.notes || `Expense #${expense.id}`}</p></div></div></td><td className="px-5 py-4 text-xs text-slate-600">{expense.category}</td><td className="px-5 py-4"><StatusPill tone={expense.expense_type === 'regular' ? 'blue' : 'amber'}>{expense.expense_type}</StatusPill></td><td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{dateLabel(expense.expense_date)}</td><td className="whitespace-nowrap px-5 py-4 text-xs font-bold">{money(expense.amount)}</td><td className="px-5 py-4"><div className="flex items-center justify-end gap-1"><button onClick={() => onEdit(expense)} title="Edit expense" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil size={14} /></button><button onClick={() => onDelete(expense)} title="Delete expense" className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={14} /></button></div></td></tr>)}</></TableFrame>{!expenses.length && <EmptyState title="No expenses found" text="Add your first expense to start tracking costs." />}</div>
  </div>
}

function ReportsPage({ reports, period, onPeriodChange, onExcelExport, onPdfExport, exportError }: { reports: Report[]; period: Period; onPeriodChange: (period: Period) => void; onExcelExport: () => void; onPdfExport: () => void; exportError: string }) {
  const chartData = useMemo(() => [...reports].reverse().map((report) => ({
    label: report.period,
    sales: Number(report.sales),
    profit: Number(report.net_profit),
  })), [reports])
  const totalSales = reports.reduce((sum, report) => sum + Number(report.sales), 0)
  const totalProfit = reports.reduce((sum, report) => sum + Number(report.net_profit), 0)
  return <div className="space-y-5"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-medium text-slate-400">A clear picture of sales and profitability.</p><h2 className="mt-2 text-2xl font-bold tracking-tight">Business reports</h2></div><div className="flex flex-wrap items-center gap-2"><label className="relative"><span className="sr-only">Report period</span><select value={period} onChange={(event) => onPeriodChange(event.target.value as Period)} className="appearance-none rounded-xl border border-slate-200 bg-white py-3 pl-4 pr-10 text-xs font-semibold capitalize outline-none focus:border-orange-400">{(['daily', 'weekly', 'monthly', 'yearly'] as Period[]).map((value) => <option key={value} value={value}>{value} report</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" /></label><button onClick={onExcelExport} disabled={!reports.length} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"><FileSpreadsheet size={15} /> Export Excel</button><button onClick={onPdfExport} disabled={!reports.length} className="flex items-center gap-2 rounded-xl bg-[#17283c] px-3.5 py-3 text-xs font-semibold text-white hover:bg-[#243c55] disabled:cursor-not-allowed disabled:opacity-50"><FileText size={15} /> Export PDF</button></div></div>
    {exportError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-xs text-red-700">{exportError}</p>}
    <div className="grid gap-4 sm:grid-cols-2"><SmallStat icon={CircleDollarSign} label="Reported sales" value={money(totalSales)} tone="orange" /><SmallStat icon={TrendingUp} label="Net profit" value={money(totalProfit)} tone="green" /></div>
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6"><div className="mb-6"><h3 className="text-sm font-bold">Sales & net profit</h3><p className="mt-1 text-xs text-slate-400">Grouped by {period} period</p></div>{chartData.length ? <div className="h-[300px] w-full"><Suspense fallback={<div className="h-full animate-pulse rounded-xl bg-slate-50" />}><AnalyticsChart data={chartData} report /></Suspense></div> : <EmptyState title="No report data yet" text="Your reports will show up when you start recording sales or expenses." />}</div>
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"><div className="px-5 py-5"><h3 className="text-sm font-bold">Period breakdown</h3></div><TableFrame headers={['Period', 'Sales', 'Product cost', 'Expenses', 'Net profit']}><>{reports.map((report) => <tr key={report.period} className="border-t border-slate-100"><td className="whitespace-nowrap px-5 py-4 text-xs font-semibold">{report.period}</td><td className="whitespace-nowrap px-5 py-4 text-xs">{money(report.sales)}</td><td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{money(report.product_cost)}</td><td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">{money(Number(report.regular_expenses) + Number(report.other_expenses))}</td><td className="whitespace-nowrap px-5 py-4 text-xs font-bold text-emerald-700">{money(report.net_profit)}</td></tr>)}</></TableFrame>{!reports.length && <EmptyState title="No report data yet" text="Choose another period or record a transaction." />}</div>
  </div>
}

function ProductForm({ product, busy, onCancel, onSubmit }: { product: Product | null; busy: boolean; onCancel: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <form onSubmit={onSubmit} className="space-y-4"><Field label="Product name"><input name="name" required defaultValue={product?.name} placeholder="e.g. Classic burger" /></Field><div className="grid grid-cols-2 gap-3"><Field label="Purchase price"><input name="purchase_price" type="number" min="0" step="0.01" required defaultValue={product?.purchase_price ?? 0} placeholder="0.00" /></Field><Field label="Selling price"><input name="selling_price" type="number" min="0" step="0.01" required defaultValue={product?.selling_price} placeholder="0.00" /></Field></div><div className="grid grid-cols-2 gap-3"><Field label="Stock quantity"><input name="stock" type="number" min="0" step="any" required defaultValue={product?.stock ?? 0} placeholder="0" /></Field><Field label="Unit"><select name="unit" defaultValue={product?.unit ?? 'pcs'}><option value="pcs">Pieces</option><option value="plate">Plate</option><option value="kg">Kilogram</option><option value="ltr">Litre</option><option value="pack">Pack</option></select></Field></div><FormActions busy={busy} onCancel={onCancel} /></form>
}

function ExpenseForm({ expense, busy, onCancel, onSubmit }: { expense: Expense | null; busy: boolean; onCancel: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <form onSubmit={onSubmit} className="space-y-4"><Field label="Expense title"><input name="title" required defaultValue={expense?.title} placeholder="e.g. Electricity bill" /></Field><div className="grid grid-cols-2 gap-3"><Field label="Category"><input name="category" defaultValue={expense?.category ?? 'General'} placeholder="e.g. Utilities" /></Field><Field label="Expense type"><select name="expense_type" defaultValue={expense?.expense_type ?? 'regular'}><option value="regular">Regular</option><option value="other">Other</option></select></Field></div><div className="grid grid-cols-2 gap-3"><Field label="Amount (₹)"><input name="amount" type="number" min="0.01" step="0.01" required defaultValue={expense?.amount} placeholder="0.00" /></Field><Field label="Date"><input name="expense_date" type="date" required defaultValue={expense?.expense_date?.slice(0, 10) ?? new Date().toISOString().slice(0, 10)} /></Field></div><Field label="Notes (optional)"><input name="notes" defaultValue={expense?.notes ?? ''} placeholder="Add a short note" /></Field><FormActions busy={busy} onCancel={onCancel} /></form>
}

function SaleForm({ products, busy, onCancel, onSubmit }: { products: Product[]; busy: boolean; onCancel: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <form onSubmit={onSubmit} className="space-y-4"><Field label="Product"><select name="product_id" required defaultValue=""><option value="" disabled>Select a product</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · {money(product.selling_price)} · {product.stock} {product.unit} available</option>)}</select></Field><Field label="Quantity"><input name="quantity" type="number" min="1" step="any" required defaultValue="1" /></Field><Field label="Payment method"><select name="payment_method"><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="credit">Credit</option></select></Field><Field label="Notes (optional)"><input name="notes" placeholder="Add a short note" /></Field>{!products.length && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">Add products with available stock before recording a sale.</p>}<FormActions busy={busy} disabled={!products.length} onCancel={onCancel} /></form>
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-slate-600">{label}</span>{children}</label>
}

function FormActions({ busy, disabled, onCancel }: { busy: boolean; disabled?: boolean; onCancel: () => void }) {
  return <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={onCancel} className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button><button disabled={busy || disabled} className="rounded-lg bg-[#17283c] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#243c55] disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Saving…' : 'Save changes'}</button></div>
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [onClose])
  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section role="dialog" aria-modal="true" aria-labelledby="modal-heading" className="my-auto w-full max-w-[470px] rounded-2xl bg-white p-5 shadow-2xl sm:p-6"><div className="mb-5 flex items-start justify-between"><div><h2 id="modal-heading" className="text-base font-bold">{title}</h2><p className="mt-1 text-xs text-slate-400">Fill in the details below.</p></div><button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close dialog"><X size={17} /></button></div>{children}</section></div>
}

function TableFrame({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[720px] border-collapse text-left"><thead><tr className="bg-slate-50/80">{headers.map((header, index) => <th key={`${header}-${index}`} className={`whitespace-nowrap px-5 py-3 text-[9px] font-bold uppercase tracking-[.1em] text-slate-400 ${index === headers.length - 1 ? 'text-right' : ''}`}>{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
}

function StatusPill({ tone, children }: { tone: 'amber' | 'green' | 'blue'; children: React.ReactNode }) {
  return <span className={`rounded-md px-2 py-1 text-[10px] font-semibold capitalize ${tone === 'green' ? 'bg-emerald-50 text-emerald-700' : tone === 'blue' ? 'bg-sky-50 text-sky-700' : 'bg-amber-50 text-amber-700'}`}>{children}</span>
}

function SmallStat({ icon: Icon, label, value, tone }: { icon: typeof Wallet; label: string; value: string; tone: 'orange' | 'green' }) {
  return <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5"><div className={`grid h-11 w-11 place-items-center rounded-xl ${tone === 'orange' ? 'bg-orange-50 text-orange-600' : 'bg-emerald-50 text-emerald-600'}`}><Icon size={19} /></div><div><p className="text-[11px] font-medium text-slate-400">{label}</p><p className="mt-1 text-lg font-bold tracking-tight">{value}</p></div></div>
}

function QuickAction({ icon: Icon, title, subtitle, onClick }: { icon: typeof PackagePlus; title: string; subtitle: string; onClick: () => void }) {
  return <button onClick={onClick} className="group flex w-full items-center gap-3 rounded-xl border border-slate-100 p-3 text-left transition hover:border-orange-200 hover:bg-orange-50/50"><div className="grid h-9 w-9 place-items-center rounded-lg bg-slate-50 text-slate-500 transition group-hover:bg-white group-hover:text-orange-600"><Icon size={16} /></div><div className="flex-1"><p className="text-xs font-semibold text-slate-700">{title}</p><p className="mt-1 text-[10px] text-slate-400">{subtitle}</p></div><ArrowRight size={14} className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-orange-500" /></button>
}

function Legend({ color, label }: { color: string; label: string }) {
  return <span className="flex items-center gap-2 text-[10px] text-slate-500"><span className={`h-2 w-2 rounded-full ${color}`} />{label}</span>
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="flex min-h-[150px] flex-col items-center justify-center px-6 py-9 text-center"><div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-slate-400"><Boxes size={18} /></div><p className="text-xs font-semibold text-slate-700">{title}</p><p className="mt-1.5 max-w-xs text-[11px] leading-5 text-slate-400">{text}</p></div>
}

export default App
