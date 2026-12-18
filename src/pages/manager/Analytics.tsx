import { Link } from 'react-router-dom'
import { Award, BarChart3, CheckCircle2, TrendingDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, DashboardSkeleton, EmptyState, ErrorState, PageHeader, ScoreBadge } from '@/components/common'
import { DepartmentChart, DimensionChart, TrendChart } from '@/components/charts'
import { TeamInsightsPanel } from '@/components/ai'
import { useEmployees, useReviews } from '@/hooks/data'
import { departmentAverages, dimensionAverages, latestByEmployee, monthlyTrend } from '@/lib/scoring'

export default function Analytics() {
  const emps = useEmployees()
  const revs = useReviews()
  if (emps.isLoading || revs.isLoading) return <><PageHeader title="Team analytics" /><DashboardSkeleton /></>
  if (emps.isError || revs.isError) return <ErrorState message={((emps.error ?? revs.error) as Error).message} onRetry={() => { emps.refetch(); revs.refetch() }} />

  const reviews = revs.data!
  const byId = new Map(emps.data!.map((e) => [e.id, e]))
  const latest = [...latestByEmployee(reviews).values()].sort((a, b) => b.average_score - a.average_score)
  const top = latest.slice(0, 5)
  const improve = latest.filter((r) => r.average_score < 3).reverse()

  const Person = ({ id, score, sub }: { id: string; score: number; sub?: string }) => {
    const e = byId.get(id)
    return (
      <li className="flex items-center gap-3 py-2.5">
        <Avatar name={e?.full_name ?? '?'} />
        <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{e?.full_name}</div><div className="truncate text-xs text-muted-foreground">{e?.department}{sub}</div></div>
        <ScoreBadge score={score} />
        <Button asChild variant="ghost" size="sm"><Link to={`/manager/history?employee=${id}`}>History</Link></Button>
      </li>
    )
  }

  if (!reviews.length) return <><PageHeader title="Team analytics" /><EmptyState icon={BarChart3} title="No review data yet" description="Analytics appear once reviews are submitted." action={<Button asChild><Link to="/manager/review">New review</Link></Button>} /></>

  return (
    <>
      <PageHeader title="Team analytics" description="All figures are computed from stored review records." />
      <div className="space-y-6">
        <TeamInsightsPanel />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><CardHeader><CardTitle>Department performance</CardTitle><CardDescription>Average score of all reviews, by department</CardDescription></CardHeader><CardContent><DepartmentChart data={departmentAverages(reviews, emps.data!)} /></CardContent></Card>
          <Card><CardHeader><CardTitle>Dimension averages</CardTitle><CardDescription>All reviews, all months</CardDescription></CardHeader><CardContent><DimensionChart data={dimensionAverages(reviews)} /></CardContent></Card>
        </div>
        <Card><CardHeader><CardTitle>Monthly performance trend</CardTitle><CardDescription>Team average per month</CardDescription></CardHeader><CardContent><TrendChart data={monthlyTrend(reviews)} /></CardContent></Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><Award className="size-4 text-success" />Top performers</CardTitle><CardDescription>Highest latest-review averages</CardDescription></CardHeader><CardContent><ul className="divide-y">{top.map((r) => <Person key={r.id} id={r.employee_id} score={r.average_score} />)}</ul></CardContent></Card>
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><TrendingDown className="size-4 text-danger" />Requiring improvement</CardTitle><CardDescription>Latest review average below 3.0</CardDescription></CardHeader><CardContent>
            {improve.length ? <ul className="divide-y">{improve.map((r) => <Person key={r.id} id={r.employee_id} score={r.average_score} />)}</ul> : <EmptyState icon={CheckCircle2} title="No one below 3.0" description="Every employee's latest average is at least 3.0." />}
          </CardContent></Card>
        </div>
      </div>
    </>
  )
}
