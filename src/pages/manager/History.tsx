import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { History as HistoryIcon, Pencil, Search, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/form'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Avatar, DashboardSkeleton, EmptyState, ErrorState, PageHeader, ScoreBadge } from '@/components/common'
import { useAuth } from '@/context/auth'
import { useEmployees, useReviews } from '@/hooks/data'
import { DIMENSIONS, formatDateTime, formatMonth, isEditable } from '@/lib/scoring'

export default function History() {
  const { profile } = useAuth()
  const [params] = useSearchParams()
  const emps = useEmployees()
  const revs = useReviews()
  const [q, setQ] = useState('')
  const [month, setMonth] = useState('all')
  const filterEmp = params.get('employee')
  const byId = useMemo(() => new Map((emps.data ?? []).map((e) => [e.id, e])), [emps.data])

  if (emps.isLoading || revs.isLoading) return <><PageHeader title="Review history" /><DashboardSkeleton /></>
  if (emps.isError || revs.isError) return <ErrorState message={((emps.error ?? revs.error) as Error).message} onRetry={() => { emps.refetch(); revs.refetch() }} />

  const all = revs.data!
  const months = [...new Set(all.map((r) => r.review_month))].sort().reverse()
  const rows = all.filter((r) => {
    const e = byId.get(r.employee_id)
    if (filterEmp && r.employee_id !== filterEmp) return false
    if (month !== 'all' && r.review_month !== month) return false
    if (q && !`${e?.full_name} ${e?.employee_code} ${r.manager_comment}`.toLowerCase().includes(q.toLowerCase())) return false
    return true
  })

  return (
    <>
      <PageHeader title="Review history" description={`${rows.length} of ${all.length} reviews`} actions={filterEmp ? <Button asChild variant="outline" size="sm"><Link to="/manager/history">Clear employee filter</Link></Button> : undefined} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_200px]">
        <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search employee or comment…" className="pl-9" aria-label="Search reviews" /></div>
        <Select value={month} onValueChange={setMonth}>
          <SelectTrigger aria-label="Filter by month"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All months</SelectItem>{months.map((m) => <SelectItem key={m} value={m}>{formatMonth(m, true)}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={HistoryIcon} title="No reviews found" description="Adjust the filters, or submit a review to get started." action={<Button asChild size="sm"><Link to="/manager/review">New review</Link></Button>} />
      ) : (
        <div className="space-y-3">
          {rows.map((r) => {
            const e = byId.get(r.employee_id)
            return (
              <Card key={r.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5"><Avatar name={e?.full_name ?? '?'} /><div><div className="text-sm font-medium">{e?.full_name ?? 'Unknown'}</div><div className="text-xs text-muted-foreground">{formatMonth(r.review_month, true)} · {e?.department}</div></div></div>
                  <div className="flex items-center gap-2"><ScoreBadge score={r.average_score} showLabel />{profile && isEditable(r, profile.id) && <Button asChild variant="ghost" size="sm"><Link to={`/manager/review?edit=${r.id}`}><Pencil />Edit</Link></Button>}</div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {DIMENSIONS.map((d) => <Badge key={d.key}>{d.label}: <span className="font-semibold text-foreground">{r[d.key]}</span></Badge>)}
                </div>
                <p className="mt-3 text-sm">{r.manager_comment}</p>
                {r.ai_summary && <div className="mt-3 rounded-md bg-primary-soft p-3 text-sm"><span className="mb-1 flex items-center gap-1 text-xs font-medium text-primary"><Sparkles className="size-3" />AI summary</span>{r.ai_summary}</div>}
                <p className="mt-3 text-xs text-muted-foreground">Submitted {formatDateTime(r.created_at)}{r.updated_at !== r.created_at && ` · updated ${formatDateTime(r.updated_at)}`}{r.is_demo && ' · demo data'}</p>
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}
