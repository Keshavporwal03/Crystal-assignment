import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const tooltipStyle = {
  contentStyle: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12, boxShadow: '0 4px 12px rgba(0,0,0,.08)' },
  labelStyle: { color: 'var(--foreground)', fontWeight: 600 },
  itemStyle: { color: 'var(--foreground)' },
  cursor: { stroke: 'var(--border)', fill: 'var(--muted)', fillOpacity: 0.5 },
}
const axis = { tickLine: false, axisLine: false, tick: { fontSize: 12 } } as const

export function TrendChart({ data, height = 240 }: { data: { label: string; average: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="var(--grid)" vertical={false} />
        <XAxis dataKey="label" {...axis} />
        <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} {...axis} />
        <Tooltip {...tooltipStyle} formatter={(v) => [Number(v).toFixed(2), 'Average']} />
        <Line type="monotone" dataKey="average" stroke="var(--chart-1)" strokeWidth={2.5} dot={{ r: 3.5, fill: 'var(--card)', strokeWidth: 2 }} activeDot={{ r: 5 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function DimensionChart({ data, height = 240 }: { data: { label: string; average: number }[]; height?: number }) {
  const colors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)']
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="var(--grid)" vertical={false} />
        <XAxis dataKey="label" {...axis} />
        <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} {...axis} />
        <Tooltip {...tooltipStyle} formatter={(v) => [Number(v).toFixed(2), 'Average']} />
        <Bar dataKey="average" radius={[4, 4, 0, 0]} maxBarSize={56}>
          {data.map((_, i) => <Cell key={i} fill={colors[i % 3]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function DepartmentChart({ data }: { data: { department: string; average: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(180, data.length * 48)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
        <CartesianGrid stroke="var(--grid)" horizontal={false} />
        <XAxis type="number" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} {...axis} />
        <YAxis type="category" dataKey="department" width={110} {...axis} />
        <Tooltip {...tooltipStyle} formatter={(v) => [Number(v).toFixed(2), 'Average']} />
        <Bar dataKey="average" fill="var(--chart-1)" radius={[0, 4, 4, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  )
}

const BAND_COLOR = { improve: 'var(--danger)', solid: 'var(--chart-1)', strong: 'var(--success)' } as const
export function DistributionChart({ data }: { data: { name: string; count: number; band: keyof typeof BAND_COLOR }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="var(--grid)" vertical={false} />
        <XAxis dataKey="name" {...axis} />
        <YAxis allowDecimals={false} {...axis} />
        <Tooltip {...tooltipStyle} formatter={(v) => [String(v), 'Employees']} />
        <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={64}>
          {data.map((d, i) => <Cell key={i} fill={BAND_COLOR[d.band]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Three lines (one per dimension) across months — used for historical comparison. */
export function DimensionHistoryChart({ data }: { data: { label: string; output_quality: number; attendance: number; teamwork: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="var(--grid)" vertical={false} />
        <XAxis dataKey="label" {...axis} />
        <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} {...axis} />
        <Tooltip {...tooltipStyle} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        <Line type="monotone" name="Output Quality" dataKey="output_quality" stroke="var(--chart-1)" strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" name="Attendance" dataKey="attendance" stroke="var(--chart-2)" strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" name="Teamwork" dataKey="teamwork" stroke="var(--chart-3)" strokeWidth={2} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}
