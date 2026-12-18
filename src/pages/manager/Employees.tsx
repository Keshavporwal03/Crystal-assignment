import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/form'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Avatar, DashboardSkeleton, EmptyState, ErrorState, PageHeader, ScoreBadge } from '@/components/common'
import { useEmployees, useReviews } from '@/hooks/data'
import { currentMonthStart, latestByEmployee, scoreBand } from '@/lib/scoring'

export default function Employees() {
  const emps = useEmployees()
  const revs = useReviews()
  const [q, setQ] = useState('')
  const [dept, setDept] = useState('all')
  const [status, setStatus] = useState('all')

  const team = useMemo(() => (emps.data ?? []).filter((e) => e.role === 'employee'), [emps.data])
  const latest = useMemo(() => latestByEmployee(revs.data ?? []), [revs.data])
  const month = currentMonthStart()
  const thisMonth = useMemo(() => new Set((revs.data ?? []).filter((r) => r.review_month === month).map((r) => r.employee_id)), [revs.data, month])
  const depts = [...new Set(team.map((e) => e.department))].sort()

  const rows = team.filter((e) => {
    const l = latest.get(e.id)
    const text = `${e.full_name} ${e.employee_code} ${e.email} ${e.designation}`.toLowerCase()
    if (q && !text.includes(q.toLowerCase())) return false
    if (dept !== 'all' && e.department !== dept) return false
    if (status === 'pending') return !thisMonth.has(e.id)
    if (status === 'none') return !l
    if (status !== 'all') return l ? scoreBand(l.average_score).band === status : false
    return true
  })

  if (emps.isLoading || revs.isLoading) return <><PageHeader title="Employees" /><DashboardSkeleton /></>
  if (emps.isError || revs.isError) return <ErrorState message={((emps.error ?? revs.error) as Error).message} onRetry={() => { emps.refetch(); revs.refetch() }} />

  return (
    <>
      <PageHeader title="Employees" description={`${team.length} team members`} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_180px_200px]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, ID, email…" className="pl-9" aria-label="Search employees" />
        </div>
        <Select value={dept} onValueChange={setDept}>
          <SelectTrigger aria-label="Filter by department"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All departments</SelectItem>{depts.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger aria-label="Filter by status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="strong">Strong</SelectItem>
            <SelectItem value="solid">Meets expectations</SelectItem>
            <SelectItem value="improve">Needs improvement</SelectItem>
            <SelectItem value="pending">Review pending this month</SelectItem>
            <SelectItem value="none">Never reviewed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={Users} title="No employees match" description="Try a different search or clear the filters." action={<Button variant="outline" size="sm" onClick={() => { setQ(''); setDept('all'); setStatus('all') }}>Clear filters</Button>} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b bg-muted/60 text-xs text-muted-foreground">
                <tr>{['Employee', 'ID', 'Department', 'Designation', 'Email', 'Current status', ''].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((e) => {
                  const l = latest.get(e.id)
                  return (
                    <tr key={e.id} className="transition-colors hover:bg-muted/40">
                      <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Avatar name={e.full_name} /><span className="font-medium">{e.full_name}</span></div></td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{e.employee_code}</td>
                      <td className="px-4 py-3">{e.department}</td>
                      <td className="px-4 py-3 text-muted-foreground">{e.designation}</td>
                      <td className="px-4 py-3 text-muted-foreground">{e.email}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {l ? <ScoreBadge score={l.average_score} showLabel /> : <Badge>Not reviewed</Badge>}
                          {!thisMonth.has(e.id) && <Badge tone="warning">Pending</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          <Button asChild variant="ghost" size="sm"><Link to={`/manager/history?employee=${e.id}`}>History</Link></Button>
                          <Button asChild variant="outline" size="sm"><Link to={`/manager/review?employee=${e.id}`}>Review</Link></Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  )
}
