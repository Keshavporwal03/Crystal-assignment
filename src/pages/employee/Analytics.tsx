import { LineChart } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DashboardSkeleton, EmptyState, ErrorState, PageHeader } from '@/components/common'
import { DimensionChart, DimensionHistoryChart, TrendChart } from '@/components/charts'
import { dimensionAverages, formatMonth, mean, monthlyTrend } from '@/lib/scoring'
import { useMyReviews } from './shared'

export default function EmployeeAnalytics() {
  const { mine, isLoading, isError, error, refetch } = useMyReviews()
  if (isLoading) return <><PageHeader title="Analytics" /><DashboardSkeleton /></>
  if (isError) return <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
  if (!mine.length) return <><PageHeader title="Analytics" /><EmptyState icon={LineChart} title="Nothing to chart yet" description="Charts appear after your first review." /></>

  const latest = mine[mine.length - 1]
  const prev = mine[mine.length - 2]
  const compare = [
    { label: 'Latest', v: latest.average_score, sub: formatMonth(latest.review_month) },
    { label: 'Previous', v: prev?.average_score, sub: prev ? formatMonth(prev.review_month) : 'No earlier review' },
    { label: 'All-time average', v: mean(mine.map((r) => r.average_score)), sub: `${mine.length} reviews` },
  ]
  return (
    <>
      <PageHeader title="Performance analytics" description="Your scores over time." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Monthly average</CardTitle><CardDescription>Overall score per month</CardDescription></CardHeader><CardContent><TrendChart data={monthlyTrend(mine)} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Dimension comparison</CardTitle><CardDescription>Your average per dimension, all months</CardDescription></CardHeader><CardContent><DimensionChart data={dimensionAverages(mine)} /></CardContent></Card>
      </div>
      <Card className="mt-4"><CardHeader><CardTitle>Dimension history</CardTitle><CardDescription>How each dimension changed month to month</CardDescription></CardHeader>
        <CardContent><DimensionHistoryChart data={mine.map((r) => ({ label: formatMonth(r.review_month), output_quality: r.output_quality, attendance: r.attendance, teamwork: r.teamwork }))} /></CardContent></Card>
      <Card className="mt-4"><CardHeader><CardTitle>Historical comparison</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {compare.map((c) => <div key={c.label} className="rounded-lg border p-4"><div className="text-xs text-muted-foreground">{c.label}</div><div className="mt-1 text-2xl font-semibold tabular-nums">{c.v?.toFixed(2) ?? '—'}</div><div className="text-xs text-muted-foreground">{c.sub}</div></div>)}
        </CardContent></Card>
    </>
  )
}
