import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { money } from './api'

type Props = {
  data: { label: string; sales: number; profit: number }[]
  report?: boolean
}

export default function AnalyticsChart({ data, report = false }: Props) {
  const salesFill = report ? 'reportSales' : 'salesFill'
  const profitFill = report ? undefined : 'profitFill'

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: report ? 4 : 3, left: report ? -15 : -20, bottom: 0 }}>
        <defs>
          <linearGradient id={salesFill} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f4a261" stopOpacity={report ? 0.23 : 0.25} />
            <stop offset="95%" stopColor="#f4a261" stopOpacity={0} />
          </linearGradient>
          {!report && <linearGradient id={profitFill} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38b98a" stopOpacity={0.16} />
            <stop offset="95%" stopColor="#38b98a" stopOpacity={0} />
          </linearGradient>}
        </defs>
        <CartesianGrid stroke="#eef1f5" strokeDasharray="4 5" vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: report ? 10 : 11, fill: '#9aa5b4' }} dy={10} minTickGap={report ? 24 : 0} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#9aa5b4' }} tickFormatter={(value: number) => value >= 1000 ? `${Math.round(value / 1000)}k` : String(value)} />
        <Tooltip formatter={(value) => money(Number(value ?? 0))} contentStyle={{ borderRadius: 12, border: '1px solid #e8ebf0', fontSize: 12 }} />
        <Area type="monotone" dataKey="sales" name="Sales" stroke="#f59b55" strokeWidth={2.5} fill={`url(#${salesFill})`} />
        <Area type="monotone" dataKey="profit" name="Net profit" stroke="#38b98a" strokeWidth={2.5} fill={profitFill ? `url(#${profitFill})` : 'transparent'} />
      </AreaChart>
    </ResponsiveContainer>
  )
}
