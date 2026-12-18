import { Link } from 'react-router-dom'
import { CalendarDays, ClipboardList, Gauge, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DashboardSkeleton, EmptyState, ErrorState, PageHeader, ScoreBadge, StatCard, ScoreBar } from '@/components/common'
import { TrendChart } from '@/components/charts'
import { DIMENSIONS, formatDateTime, formatMonth, mean, monthlyTrend } from '@/lib/scoring'
import { useMyReviews } from './shared'

export default function EmployeeOverview() {
  const { mine, profile, isLoading, isError, error, refetch } = useMyReviews()
  if (isLoading || !profile) return <><PageHeader title="Overview" /><DashboardSkeleton /></>
  if (isError) return <ErrorState message={(error as Error).message} onRetry={() => refetch()} />

  const latest = mine[mine.length - 1]
  const prev = mine[mine.length - 2]
  const delta = latest && prev ? Math.round((latest.average_score - prev.average_score) * 100) / 100 : null
  const avg = mean(mine.map((r) => r.average_score))

  return (
    <>
      <PageHeader title={`Hello, ${profile.full_name.split(' ')[0]}`} description={`${profile.designation} · ${profile.department} · ${profile.employee_code}`} />
      {!latest ? (
        <EmptyState icon={ClipboardList} title="No reviews yet" description="Your manager has not submitted a monthly review for you yet. Scores and feedback will appear here." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Average score" value={avg?.toFixed(2)} icon={Gauge} hint="across all reviews, out of 5" />
            <StatCard label="Total reviews" value={mine.length} icon={ClipboardList} />
            <StatCard label="Latest review" value={latest.average_score.toFixed(2)} icon={CalendarDays} hint={formatMonth(latest.review_month, true)} />
            <StatCard label="Trend" icon={delta !== null && delta < 0 ? TrendingDown : TrendingUp} value={delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(2)}`} hint={delta === null ? 'Needs two reviews' : 'vs previous review'} />
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-[3fr_2fr]">
            <Card><CardHeader><CardTitle>Performance trend</CardTitle><CardDescription>Monthly average score</CardDescription></CardHeader><CardContent><TrendChart data={monthlyTrend(mine)} /></CardContent></Card>
            <Card>
              <CardHeader className="flex-row items-start justify-between"><div className="space-y-1"><CardTitle>Latest review</CardTitle><CardDescription>{formatMonth(latest.review_month, true)}</CardDescription></div><ScoreBadge score={latest.average_score} showLabel /></CardHeader>
              <CardContent className="space-y-3">
                {DIMENSIONS.map((d) => <div key={d.key}><div className="mb-1 flex justify-between text-xs"><span>{d.label}</span><span className="font-semibold tabular-nums">{latest[d.key]}/5</span></div><ScoreBar value={latest[d.key]} /></div>)}
                <div className="rounded-md bg-muted p-3 text-sm"><div className="mb-1 text-xs font-medium text-muted-foreground">Manager feedback</div>{latest.manager_comment}</div>
                <p className="text-xs text-muted-foreground">Submitted {formatDateTime(latest.created_at)}</p>
              </CardContent>
            </Card>
          </div>
          <Card className="mt-6">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
              <div className="flex items-center gap-3"><Sparkles className="size-5 text-primary" /><div><p className="text-sm font-medium">AI performance assistant</p><p className="text-xs text-muted-foreground">Personalised analysis and next steps based on your reviews.</p></div></div>
              <Button asChild variant="outline"><Link to="/employee/assistant">Open assistant</Link></Button>
            </CardContent>
          </Card>
        </>
      )}
    </>
  )
}
