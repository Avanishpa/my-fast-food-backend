import { useState, type ChangeEvent } from 'react'
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react'
import {
  type ImportKind,
  type ImportProgress,
  type ImportResult,
} from './spreadsheet-types'

const labels: Record<ImportKind, string> = {
  products: 'products',
  sales: 'sales',
  expenses: 'expenses',
}

const instructions: Record<ImportKind, string> = {
  products: 'Required columns: name, selling_price. Optional: purchase_price, stock, unit.',
  sales: 'Required columns: product_id or product_name, quantity (or qty). Each row makes one sale; the product must already exist and have stock.',
  expenses: 'Required columns: title, amount. Optional: category, expense_type (regular/other), expense_date (YYYY-MM-DD), notes.',
}

const templateNotes: Record<ImportKind, string> = {
  products: 'The downloaded workbook includes sample rows. Replace or remove them before importing your own data.',
  sales: 'The downloaded workbook includes sample rows. Import Products first so the sample product names exist; replace or remove these rows before importing your own data.',
  expenses: 'The downloaded workbook includes sample rows. Replace or remove them before importing your own data.',
}

type Props = {
  kind: ImportKind
  busy: boolean
  progress: ImportProgress | null
  result: ImportResult | null
  error: string
  onClose: () => void
  onImport: (file: File) => void
}

export default function ImportDialog({ kind, busy, progress, result, error, onClose, onImport }: Props) {
  const [templateError, setTemplateError] = useState('')

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file) onImport(file)
  }

  const getTemplate = async () => {
    setTemplateError('')
    try {
      const { downloadImportTemplate } = await import('./spreadsheet-template')
      await downloadImportTemplate(kind)
    } catch (downloadError) {
      setTemplateError(downloadError instanceof Error ? downloadError.message : 'Could not download template.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose() }}>
      <section role="dialog" aria-modal="true" aria-labelledby="import-heading" className="my-auto w-full max-w-[520px] rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="mb-5 flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><FileSpreadsheet size={19} /></div>
            <div><h2 id="import-heading" className="text-base font-bold">Import {labels[kind]} from Excel</h2><p className="mt-1 text-xs text-slate-400">Upload an .xlsx workbook to add records.</p></div>
          </div>
          <button onClick={onClose} disabled={busy} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-40" aria-label="Close dialog"><X size={17} /></button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <p className="text-xs font-semibold text-slate-700">Excel column format</p>
          <p className="mt-1.5 text-xs leading-5 text-slate-500">{instructions[kind]}</p>
          <p className="mt-2 text-[11px] leading-4 text-slate-500">{templateNotes[kind]}</p>
          <button onClick={() => void getTemplate()} disabled={busy} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 hover:text-orange-800 disabled:opacity-50"><Download size={14} /> Download template</button>
          {templateError && <p role="alert" className="mt-2 text-[11px] text-red-600">{templateError}</p>}
        </div>

        {!busy && !result && (
          <label className="mt-4 flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-slate-300 px-5 py-7 text-center transition hover:border-orange-400 hover:bg-orange-50/30">
            <span className="mb-2 grid h-10 w-10 place-items-center rounded-full bg-white text-slate-500 shadow-sm"><Upload size={17} /></span>
            <span className="text-xs font-semibold text-slate-700">Choose an Excel file</span>
            <span className="mt-1 text-[11px] text-slate-400">.xlsx format</span>
            <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={handleFile} className="sr-only" />
          </label>
        )}

        {busy && progress && (
          <div className="mt-5">
            <div className="mb-2 flex justify-between text-xs"><span className="font-semibold text-slate-700">Importing rows…</span><span className="text-slate-500">{progress.completed} / {progress.total}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-orange-400 transition-all" style={{ width: `${progress.total ? progress.completed / progress.total * 100 : 0}%` }} /></div>
            <p className="mt-2 text-[11px] text-slate-400">Please keep this window open until the import finishes.</p>
          </div>
        )}

        {error && <div role="alert" className="mt-4 flex gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-xs text-red-700"><AlertCircle size={15} className="mt-0.5 shrink-0" /><span>{error}</span></div>}

        {result && (
          <div className="mt-4 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800"><CheckCircle2 size={17} className={result.failures.length ? 'text-amber-500' : 'text-emerald-600'} />{result.succeeded} imported, {result.failures.length} failed</div>
            {result.failures.length > 0 && <div className="mt-3 max-h-40 space-y-2 overflow-y-auto border-t border-slate-100 pt-3">{result.failures.slice(0, 20).map((failure) => <p key={`${failure.row}-${failure.message}`} className="text-[11px] leading-4 text-red-700">Row {failure.row}: {failure.message}</p>)}{result.failures.length > 20 && <p className="text-[11px] text-slate-500">{result.failures.length - 20} more errors not shown.</p>}</div>}
            {result.succeeded > 0 && <p className="mt-3 text-[11px] text-slate-500">Successfully imported rows were saved. Failed rows can be corrected and imported again.</p>}
          </div>
        )}

        <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
          <button onClick={onClose} disabled={busy} className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">{result || error ? 'Close' : 'Cancel'}</button>
        </div>
      </section>
    </div>
  )
}
