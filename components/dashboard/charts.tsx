'use client'

import { formatCompact, formatMoney } from '@/lib/format'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Cell,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const COLORS = ['var(--primary)', 'var(--chart-green)', 'var(--chart-amber)', 'var(--chart-slate)', 'var(--danger)']

const axisProps = {
  tick: { fontSize: 12, fill: 'var(--muted-foreground)' },
  tickLine: false,
  axisLine: { stroke: 'var(--border)' },
} as const

const tooltipFormatter = (value: unknown) => formatMoney(Number(value))

const tooltipStyle = {
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--surface)',
  color: 'var(--foreground)',
  fontSize: 13,
}

type TrendPoint = {
  label: string
  sales: number
  collections: number
  expenses: number
  purchases: number
  previousSales: number | null
}

export function TrendChart({
  points,
  showSales,
  showExpenses,
  showPurchases,
  showPrevious,
}: {
  points: TrendPoint[]
  showSales: boolean
  showExpenses: boolean
  showPurchases: boolean
  showPrevious: boolean
}) {
  return (
    <div role="img" aria-label="Line chart of sales, collections and expenses over the selected period" className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 288 }}>
        <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} width={56} tickFormatter={(value) => formatCompact(Number(value))} />
          <Tooltip formatter={tooltipFormatter} contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 13 }} />
          {showSales ? (
            <Line type="monotone" dataKey="sales" name="Sales" stroke={COLORS[0]} strokeWidth={2.5} dot={false} />
          ) : null}
          {showSales && showPrevious ? (
            <Line
              type="monotone"
              dataKey="previousSales"
              name="Sales (comparison)"
              stroke={COLORS[3]}
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
            />
          ) : null}
          {showSales ? (
            <Line type="monotone" dataKey="collections" name="Collected" stroke={COLORS[1]} strokeWidth={2} dot={false} />
          ) : null}
          {showExpenses ? (
            <Line type="monotone" dataKey="expenses" name="Expenses" stroke={COLORS[4]} strokeWidth={2} dot={false} />
          ) : null}
          {showPurchases ? (
            <Line type="monotone" dataKey="purchases" name="Purchases" stroke={COLORS[2]} strokeWidth={2} dot={false} />
          ) : null}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function MonthlyChart({
  points,
  showProfit,
  showExpenses,
}: {
  points: { month: string; sales: number; expenses: number; profit: number }[]
  showProfit: boolean
  showExpenses: boolean
}) {
  return (
    <div role="img" aria-label="Monthly sales, expenses and profit for the year" className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 288 }}>
        <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="month" {...axisProps} />
          <YAxis {...axisProps} width={56} tickFormatter={(value) => formatCompact(Number(value))} />
          <Tooltip formatter={tooltipFormatter} contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 13 }} />
          <Bar dataKey="sales" name="Sales" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
          {showExpenses ? <Bar dataKey="expenses" name="Expenses" fill={COLORS[4]} radius={[4, 4, 0, 0]} /> : null}
          {showProfit ? (
            <Line type="monotone" dataKey="profit" name="Operating profit" stroke={COLORS[1]} strokeWidth={2.5} dot={{ r: 3 }} />
          ) : null}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

export function DonutChart({ slices, label }: { slices: { name: string; value: number }[]; label: string }) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  return (
    <div className="flex flex-col gap-4">
      <div role="img" aria-label={label} className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 176 }}>
          <PieChart>
            <Pie data={slices} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="90%" paddingAngle={2} stroke="none">
              {slices.map((slice, index) => (
                <Cell key={slice.name} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={tooltipFormatter} contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="flex flex-col gap-2 text-sm">
        {slices.map((slice, index) => (
          <li key={slice.name} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="size-3 shrink-0 rounded-sm"
                style={{ background: COLORS[index % COLORS.length] }}
              />
              <span className="truncate capitalize">{slice.name.replaceAll('_', ' ')}</span>
            </span>
            <span className="shrink-0 font-mono tabular-nums">
              {formatMoney(slice.value)}
              <span className="ml-2 text-muted-foreground">
                {total > 0 ? `${Math.round((slice.value / total) * 100)}%` : '0%'}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
