import { useState } from 'react'
import { ArrowDownUp, GitCommitVertical, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DashboardSkeleton, EmptyState, ErrorState, PageHeader, ScoreBadge } from '@/components/common'
import { DIMENSIONS, formatDateTime, formatMonth } from '@/lib/scoring'
import { useMyReviews } from './shared'

export default function Timeline() {
  const { mine, isLoading, isError, error, refetch } = useMyReviews()
  const [newestFirst, setNewestFirst] = useState(true)
  if (isLoading) return <><PageHeader title="Timeline" /><DashboardSkeleton /></>
  if (isError) return <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
  const items = newestFirst ? [...mine].reverse() : mine

  return (
    <>
      <PageHeader title="Performance timeline" description="Your monthly reviews and manager feedback." actions={mine.length > 1 ? <Button variant="outline" size="sm" onClick={() => setNewestFirst((n) => !n)}><ArrowDownUp />{newestFirst ? 'Newest first' : 'Oldest first'}</Button> : undefined} />
      {items.length === 0 ? <EmptyState icon={GitCommitVertical} title="No reviews yet" description="Reviews appear here once your manager submits them." /> : (
        <ol className="relative ml-3 border-l pl-6">
          {items.map((r) => (
            <li key={r.id} className="relative pb-6 last:pb-0">
              <span className="absolute -left-[31px] top-4 size-3 rounded-full border-2 border-primary bg-card" />
              <Card className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-semibold">{formatMonth(r.review_month, true)}</h2><ScoreBadge score={r.average_score} showLabel /></div>
                <div className="mt-3 flex flex-wrap gap-2">{DIMENSIONS.map((d) => <Badge key={d.key}>{d.label}: <span className="font-semibold text-foreground">{r[d.key]}/5</span></Badge>)}</div>
                <div className="mt-3 rounded-md bg-muted p-3 text-sm"><div className="mb-1 text-xs font-medium text-muted-foreground">Manager feedback</div>{r.manager_comment}</div>
                {r.ai_summary && <div className="mt-3 rounded-md bg-primary-soft p-3 text-sm"><span className="mb-1 flex items-center gap-1 text-xs font-medium text-primary"><Sparkles className="size-3" />AI summary (not written by your manager)</span>{r.ai_summary}</div>}
                <p className="mt-3 text-xs text-muted-foreground">Reviewed {formatDateTime(r.created_at)}</p>
              </Card>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
