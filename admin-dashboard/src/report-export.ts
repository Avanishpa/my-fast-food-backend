import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import writeXlsxFile, { type SheetData } from 'write-excel-file/browser'
import type { Report } from './api'

export async function downloadReportExcel(reports: Report[], period: string) {
  const headers = [
    'Period',
    'Sales',
    'Product cost',
    'Regular expenses',
    'Other expenses',
    'Total expenses',
    'Net profit',
  ]
  const data: SheetData = [
    headers.map((value) => ({ value, fontWeight: 'bold' })),
    ...reports.map((report) => [
      report.period,
      Number(report.sales),
      Number(report.product_cost),
      Number(report.regular_expenses),
      Number(report.other_expenses),
      Number(report.total_expenses),
      Number(report.net_profit),
    ]),
  ]
  const file = await writeXlsxFile(data, { sheet: `${period} report` })
  await file.toFile(`restaurant-${period}-report.xlsx`)
}

export function downloadReportPdf(reports: Report[], period: string) {
  const document = new jsPDF({ orientation: 'landscape' })
  document.setFontSize(18)
  document.text(`${period.toUpperCase()} BUSINESS REPORT`, 14, 17)
  document.setFontSize(9)
  document.setTextColor(100)
  document.text(
    `Generated ${new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}`,
    14,
    24,
  )

  autoTable(document, {
    startY: 31,
    head: [[
      'Period',
      'Sales',
      'Product cost',
      'Regular expenses',
      'Other expenses',
      'Total expenses',
      'Net profit',
    ]],
    body: reports.map((report) => [
      report.period,
      ...[
        report.sales,
        report.product_cost,
        report.regular_expenses,
        report.other_expenses,
        report.total_expenses,
        report.net_profit,
      ].map((value) => `INR ${Number(value).toLocaleString('en-IN')}`),
    ]),
    headStyles: { fillColor: [23, 40, 60] },
    styles: { fontSize: 9, cellPadding: 3 },
    alternateRowStyles: { fillColor: [247, 248, 250] },
  })

  document.save(`restaurant-${period}-report.pdf`)
}
