import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Info, Lightbulb, RefreshCw, Sparkles, Target, TrendingUp } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { AIBadge, EmptyState, ErrorState } from '@/components/common'
import { getEmployeeInsights, getTeamInsights } from '@/lib/ai'
import type { AIEnvelope, EmployeeInsightContent, TeamInsightContent } from '@/lib/types'
import { useEmployees } from '@/hooks/data'

function Notice({ text }: { text: string }) {
  return (
    <div className="flex gap-2 rounded-md border border-warning/30 bg-warning-soft p-3 text-xs text-warning" role="status">
      <Info className="mt-0.5 size-4 shrink-0" />
      <span>{text}</span>
    </div>
  )
}
const Disclaimer = () => (
  <p className="text-[11px] text-muted-foreground">
    AI suggestions are generated from recorded scores and comments only. They are separate from manager feedback and are not used for employment decisions.
  </p>
)
function List({ items, icon: Icon, tone }: { items: string[]; icon: typeof Info; tone: string }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">Nothing notable.</p>
  return (
    <ul className="space-y-2">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2 text-sm"><Icon className={`mt-0.5 size-4 shrink-0 ${tone}`} /><span>{t}</span></li>
      ))}
    </ul>
  )
}

function useRegenerate<T>(key: unknown[], fetcher: (force: boolean) => Promise<AIEnvelope<T>>) {
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  return {
    busy,
    run: async () => {
      setBusy(true)
      try {
        qc.setQueryData(key, await fetcher(true))
        toast.success('Insights refreshed')
      } catch (e) {
        toast.error('Could not refresh insights', { description: (e as Error).message })
      } finally { setBusy(false) }
    },
  }
}

const Loading = ({ label }: { label: string }) => (
  <div className="space-y-3" aria-busy="true" role="status">
    <p className="text-sm text-muted-foreground">{label}</p>
    <Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-24 w-full" />
  </div>
)

/** Personal analysis + recommendations. employeeId is only needed when a manager views someone else. */
export function EmployeeInsightsPanel({ employeeId }: { employeeId?: string }) {
  const key = ['ai', 'employee', employeeId ?? 'me']
  const q = useQuery({ queryKey: key, queryFn: () => getEmployeeInsights(employeeId), staleTime: Infinity, retry: false })
  const regen = useRegenerate<EmployeeInsightContent>(key, (f) => getEmployeeInsights(employeeId, f))

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">Performance analysis {q.data && !q.data.empty && <AIBadge source={q.data.source} model={q.data.model} />}</CardTitle>
            <CardDescription>Based on your monthly scores, score changes over time and your manager's written feedback.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={regen.run} disabled={regen.busy || q.isLoading} aria-label="Regenerate insights">
            <RefreshCw className={regen.busy ? 'animate-spin' : ''} />Regenerate
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {q.isLoading && <Loading label="Analysing performance history…" />}
          {q.isError && <ErrorState message={`The AI assistant could not be reached: ${(q.error as Error).message}. Your scores and feedback are unaffected.`} onRetry={() => q.refetch()} />}
          {q.data?.empty && <EmptyState icon={Sparkles} title="No insights yet" description={q.data.notice} />}
          {q.data?.content && (
            <>
              {q.data.notice && <Notice text={q.data.notice} />}
              <p className="text-sm leading-relaxed">{q.data.content.analysis.summary}</p>
              <div className="grid gap-5 md:grid-cols-2">
                <div><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Strengths</h4><List items={q.data.content.analysis.strengths} icon={CheckCircle2} tone="text-success" /></div>
                <div><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Focus areas</h4><List items={q.data.content.analysis.focus_areas} icon={Target} tone="text-warning" /></div>
              </div>
              {q.data.content.analysis.trend_note && <div className="flex gap-2 rounded-md bg-muted p-3 text-sm"><TrendingUp className="mt-0.5 size-4 shrink-0 text-primary" /><span>{q.data.content.analysis.trend_note}</span></div>}
              {q.data.content.analysis.data_note && <p className="text-xs text-muted-foreground">Note: {q.data.content.analysis.data_note}</p>}
            </>
          )}
        </CardContent>
      </Card>

      {q.data?.content && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Lightbulb className="size-4 text-warning" />Suggested next steps <AIBadge source={q.data.source} model={q.data.model} /></CardTitle>
            <CardDescription>Practical ideas tied to your actual scores. Discuss them with your manager.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="space-y-3">
              {q.data.content.recommendations.map((r, i) => (
                <li key={i} className="flex gap-3 rounded-lg border p-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{r.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{r.action}</p>
                    {r.based_on && <p className="mt-1.5 text-xs text-muted-foreground">Based on: <span className="text-foreground">{r.based_on}</span></p>}
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex items-center justify-between gap-2">
              <Disclaimer />
              {q.data.cached && <span className="shrink-0 text-[11px] text-muted-foreground">Saved result — data unchanged</span>}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

/** Manager team insights. Employee codes in the AI text are swapped for names client-side. */
export function TeamInsightsPanel() {
  const key = ['ai', 'team']
  const q = useQuery({ queryKey: key, queryFn: () => getTeamInsights(), staleTime: Infinity, retry: false })
  const regen = useRegenerate<TeamInsightContent>(key, (f) => getTeamInsights(f))
  const emps = useEmployees()
  const names = new Map((emps.data ?? []).map((e) => [e.employee_code, e.full_name]))
  const named = (t: string) => t.replace(/CG-DEMO-[A-Z]?\d+/g, (c) => names.get(c) ?? c)
  const c = q.data?.content

  const Section = ({ title, items, icon, tone }: { title: string; items: string[]; icon: typeof Info; tone: string }) => (
    <div><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h4><List items={items.map(named)} icon={icon} tone={tone} /></div>
  )
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" />Team insights {q.data && !q.data.empty && <AIBadge source={q.data.source} model={q.data.model} />}</CardTitle>
          <CardDescription>Trends, gaps and patterns across the last six months. Only de-identified scores and comments are sent to the AI.</CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={regen.run} disabled={regen.busy || q.isLoading}><RefreshCw className={regen.busy ? 'animate-spin' : ''} />Regenerate</Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {q.isLoading && <Loading label="Analysing team data…" />}
        {q.isError && <ErrorState message={`The AI service could not be reached: ${(q.error as Error).message}. All charts on this page are unaffected.`} onRetry={() => q.refetch()} />}
        {q.data?.empty && <EmptyState icon={Sparkles} title="Not enough data" description={q.data.notice} />}
        {c && (
          <>
            {q.data?.notice && <Notice text={q.data.notice} />}
            <p className="text-sm font-medium leading-relaxed">{named(c.headline)}</p>
            <div className="grid gap-5 md:grid-cols-2">
              <Section title="Team trends" items={c.trends} icon={TrendingUp} tone="text-primary" />
              <Section title="Positive patterns" items={c.positives} icon={CheckCircle2} tone="text-success" />
              <Section title="Common gaps" items={c.gaps} icon={Target} tone="text-warning" />
              <Section title="Needs managerial attention" items={c.attention} icon={Info} tone="text-danger" />
            </div>
            {c.data_notes && <p className="text-xs text-muted-foreground">Note: {c.data_notes}</p>}
            <div className="flex items-center justify-between gap-2"><Disclaimer />{q.data?.cached && <span className="shrink-0 text-[11px] text-muted-foreground">Saved result — data unchanged</span>}</div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
