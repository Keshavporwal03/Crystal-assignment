import type { ReactNode } from 'react'
import { AlertTriangle, Sparkles, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { scoreBand } from '@/lib/scoring'
import { cn } from '@/lib/utils'

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  )
}

export function StatCard({ label, value, hint, icon: Icon }: { label: string; value: ReactNode; hint?: ReactNode; icon: LucideIcon }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between text-muted-foreground">
        <span className="text-xs font-medium">{label}</span>
        <Icon className="size-4" />
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </Card>
  )
}

const TONE = { strong: 'success', solid: 'primary', improve: 'danger' } as const
export function ScoreBadge({ score, showLabel = false }: { score: number; showLabel?: boolean }) {
  const { band, label } = scoreBand(score)
  return (
    <Badge tone={TONE[band]} className="tabular-nums">
      {score.toFixed(2)}
      {showLabel && <span className="font-normal">· {label}</span>}
    </Badge>
  )
}

/** Five-segment bar for a 1-5 value. */
export function ScoreBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn('flex gap-0.5', className)} role="img" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cn('h-1.5 flex-1 rounded-full', i <= Math.round(value) ? 'bg-primary' : 'bg-muted')} />
      ))}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center">
      <div className="mb-3 rounded-full bg-muted p-3 text-muted-foreground"><Icon className="size-5" /></div>
      <p className="font-medium">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-xl border border-danger/30 bg-danger-soft px-6 py-8 text-center">
      <AlertTriangle className="mb-2 size-5 text-danger" />
      <p className="text-sm font-medium text-danger">Something went wrong</p>
      <p className="mt-1 max-w-md text-xs text-danger/90">{message}</p>
      {onRetry && <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>Try again</Button>}
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-72 rounded-xl" /><Skeleton className="h-72 rounded-xl" /></div>
    </div>
  )
}

/** Marks content as AI-generated so it is never confused with manager feedback. */
export function AIBadge({ source, model }: { source?: string; model?: string | null }) {
  return (
    <Badge tone={source === 'fallback' ? 'warning' : 'primary'} title={model ? `Model: ${model}` : undefined}>
      <Sparkles className="size-3" />
      {source === 'fallback' ? 'AI unavailable · rule-based' : 'AI suggestion'}
    </Badge>
  )
}

export const AVATAR_BG = 'bg-primary-soft text-primary'
export function Avatar({ name, className }: { name: string; className?: string }) {
  const ini = name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  return <span className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold', AVATAR_BG, className)}>{ini}</span>
}
