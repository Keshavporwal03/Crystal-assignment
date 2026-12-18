import { Link } from 'react-router-dom'
import { CheckCircle2, ClipboardList, Clock, Gauge, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, DashboardSkeleton, EmptyState, ErrorState, PageHeader, StatCard } from '@/components/common'
import { DistributionChart, TrendChart } from '@/components/charts'
import { useEmployees, useReviews } from '@/hooks/data'
import { currentMonthStart, distribution, formatMonth, latestByEmployee, mean, monthlyTrend } from '@/lib/scoring'

export default function ManagerOverview() {
  const emps = useEmployees()
  const revs = useReviews()
  if (emps.isLoading || revs.isLoading) return <><PageHeader title="Overview" /><DashboardSkeleton /></>
  if (emps.isError || revs.isError) return <ErrorState message={((emps.error ?? revs.error) as Error).message} onRetry={() => { emps.refetch(); revs.refetch() }} />

  const team = emps.data!.filter((e) => e.role === 'employee')
  const reviews = revs.data!
  const month = currentMonthStart()
  const done = new Set(reviews.filter((r) => r.review_month === month).map((r) => r.employee_id))
  const pending = team.filter((e) => !done.has(e.id))
  const latest = [...latestByEmployee(reviews).values()]
  const teamAvg = mean(latest.map((r) => r.average_score))
  const trend = monthlyTrend(reviews).slice(-6)

  return (
    <>
      <PageHeader title="Overview" description={`Team performance for ${formatMonth(month, true)} and recent months.`} actions={<Button asChild><Link to="/manager/review">New review</Link></Button>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total employees" value={team.length} icon={Users} hint="Active team members" />
        <StatCard label="Reviews completed" value={done.size} icon={CheckCircle2} hint={`this month · ${team.length ? Math.round((done.size / team.length) * 100) : 0}% done`} />
        <StatCard label="Reviews pending" value={pending.length} icon={Clock} hint={`for ${formatMonth(month)}`} />
        <StatCard label="Team average" value={teamAvg?.toFixed(2) ?? '—'} icon={Gauge} hint="latest review per employee, out of 5" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Performance distribution</CardTitle><CardDescription>Employees by their latest review average</CardDescription></CardHeader>
          <CardContent>{latest.length ? <DistributionChart data={distribution(latest)} /> : <EmptyState icon={ClipboardList} title="No reviews yet" />}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Monthly performance trend</CardTitle><CardDescription>Team average per month (last 6 months)</CardDescription></CardHeader>
          <CardContent>{trend.length ? <TrendChart data={trend} /> : <EmptyState icon={ClipboardList} title="No reviews yet" />}</CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader><CardTitle>Pending reviews · {formatMonth(month)}</CardTitle><CardDescription>Employees without a review this month</CardDescription></CardHeader>
        <CardContent>
          {pending.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="All caught up" description="Every employee has a review for this month." />
          ) : (
            <ul className="divide-y">
              {pending.map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2.5">
                  <Avatar name={e.full_name} />
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{e.full_name}</div><div className="truncate text-xs text-muted-foreground">{e.department} · {e.designation}</div></div>
                  <Button asChild variant="outline" size="sm"><Link to={`/manager/review?employee=${e.id}`}>Review</Link></Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  )
}
