export type ImportKind = 'products' | 'sales' | 'expenses'
export type ImportFailure = { row: number; message: string }
export type ImportResult = { succeeded: number; failures: ImportFailure[] }
export type ImportProgress = { completed: number; total: number }
