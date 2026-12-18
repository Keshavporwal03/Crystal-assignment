import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, Loader2, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldError, Label, Textarea } from '@/components/ui/form'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AIBadge, DashboardSkeleton, ErrorState, PageHeader, ScoreBadge } from '@/components/common'
import { useAuth } from '@/context/auth'
import { useEmployees, useReviews } from '@/hooks/data'
import { generateReviewSummary } from '@/lib/ai'
import { computeAverage, currentMonthStart, DIMENSIONS, formatMonth, lastMonths, RATING_WORD, reviewSchema, scoreBand, type ReviewForm } from '@/lib/scoring'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'

function RatingSelector({ label, hint, value, onChange, levels, error }: { label: string; hint: string; value?: number; onChange: (n: number) => void; levels: Record<number, string>; error?: string }) {
  return (
    <fieldset className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <legend className="text-sm font-medium">{label}</legend>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </div>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            title={levels[n]}
            onClick={() => onChange(n)}
            className={cn('flex h-14 flex-col items-center justify-center rounded-lg border text-sm font-semibold shadow-sm transition-colors hover:border-primary', value === n ? 'border-primary bg-primary text-primary-foreground hover:border-primary' : 'bg-card')}
          >
            {n}
            <span className={cn('text-[10px] font-normal', value === n ? 'opacity-90' : 'text-muted-foreground')}>{RATING_WORD[n]}</span>
          </button>
        ))}
      </div>
      <p className="min-h-5 text-xs text-muted-foreground">{value ? <><span className="font-medium text-foreground">{value} — </span>{levels[value]}</> : 'Select a rating from 1 to 5.'}</p>
      <FieldError message={error} />
    </fieldset>
  )
}

export default function NewReview() {
  const { profile } = useAuth()
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const emps = useEmployees()
  const revs = useReviews()
  const editId = params.get('edit')
  const editing = useMemo(() => revs.data?.find((r) => r.id === editId), [revs.data, editId])
  const months = useMemo(() => lastMonths(6), [])
  const [submitted, setSubmitted] = useState<{ avg: number; name: string; month: string; reviewId: string; wasEdit: boolean } | null>(null)
  const [ai, setAi] = useState<{ state: 'loading' | 'done' | 'error'; text?: string; source?: string; notice?: string }>({ state: 'loading' })
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<ReviewForm>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { employee_id: params.get('employee') ?? '', review_month: currentMonthStart(), manager_comment: '' },
  })
  const { control, register, handleSubmit, watch, reset, formState: { errors, isSubmitting } } = form
  const v = watch()

  useEffect(() => {
    if (editing) reset({ employee_id: editing.employee_id, review_month: editing.review_month, output_quality: editing.output_quality, attendance: editing.attendance, teamwork: editing.teamwork, manager_comment: editing.manager_comment })
  }, [editing, reset])

  if (emps.isLoading || revs.isLoading) return <><PageHeader title="New review" /><DashboardSkeleton /></>
  if (emps.isError || revs.isError) return <ErrorState message={((emps.error ?? revs.error) as Error).message} />

  const team = emps.data!.filter((e) => e.role === 'employee')
  const taken = new Set(revs.data!.map((r) => `${r.employee_id}|${r.review_month}`))
  const isDuplicate = !editing && !!v.employee_id && !!v.review_month && taken.has(`${v.employee_id}|${v.review_month}`)
  const ready = v.output_quality && v.attendance && v.teamwork
  const avg = ready ? computeAverage(v.output_quality, v.attendance, v.teamwork) : null
  const band = avg !== null ? scoreBand(avg) : null

  async function onSubmit(values: ReviewForm) {
    setServerError(null)
    if (isDuplicate) return
    const payload = { output_quality: values.output_quality, attendance: values.attendance, teamwork: values.teamwork, manager_comment: values.manager_comment.trim() }
    const res = editing
      ? await supabase.from('performance_reviews').update(payload).eq('id', editing.id).select().single()
      : await supabase.from('performance_reviews').insert({ ...payload, employee_id: values.employee_id, review_month: values.review_month, manager_id: profile!.id }).select().single()
    if (res.error || !res.data) {
      const msg = res.error?.code === '23505' ? 'A review for this employee and month already exists.' : res.error?.message ?? 'Review was not saved (it may be outside the 7-day edit window).'
      setServerError(msg)
      toast.error('Review not saved', { description: msg })
      return
    }
    const emp = team.find((e) => e.id === values.employee_id)!
    toast.success(editing ? 'Review updated' : 'Review submitted', { description: `${emp.full_name} · ${formatMonth(values.review_month)}` })
    qc.invalidateQueries({ queryKey: ['reviews'] })
    qc.invalidateQueries({ queryKey: ['ai'] })
    setSubmitted({ avg: res.data.average_score, name: emp.full_name, month: values.review_month, reviewId: res.data.id, wasEdit: !!editing })
    setAi({ state: 'loading' })
    generateReviewSummary(res.data.id)
      .then((r) => { setAi({ state: 'done', text: r.content?.summary, source: r.source, notice: r.notice }); qc.invalidateQueries({ queryKey: ['reviews'] }) })
      .catch((e: Error) => setAi({ state: 'error', notice: e.message }))
  }

  if (submitted) {
    const b = scoreBand(submitted.avg)
    return (
      <>
        <PageHeader title={submitted.wasEdit ? 'Review updated' : 'Review submitted'} />
        <Card className="max-w-2xl">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-center gap-3"><CheckCircle2 className="size-6 text-success" /><div><p className="font-medium">{submitted.name} · {formatMonth(submitted.month, true)}</p><p className="text-sm text-muted-foreground">Average score <ScoreBadge score={submitted.avg} showLabel /> ({b.label})</p></div></div>
            <div className="rounded-lg border p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium">AI summary {ai.state !== 'loading' && ai.state !== 'error' && <AIBadge source={ai.source} />}</div>
              {ai.state === 'loading' && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Generating summary…</p>}
              {ai.state === 'done' && <><p className="text-sm">{ai.text}</p>{ai.notice && <p className="mt-2 text-xs text-warning">{ai.notice}</p>}</>}
              {ai.state === 'error' && <p className="text-sm text-muted-foreground">The AI summary could not be generated ({ai.notice}). The review itself was saved.</p>}
              <p className="mt-2 text-[11px] text-muted-foreground">Visible to the employee, labelled as AI. It does not replace your written feedback.</p>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => { setSubmitted(null); reset({ employee_id: '', review_month: currentMonthStart(), manager_comment: '' }) }}>Review another</Button>
              <Button asChild variant="outline"><Link to="/manager/history">View history</Link></Button>
            </div>
          </CardContent>
        </Card>
      </>
    )
  }

  return (
    <>
      <PageHeader title={editing ? 'Edit review' : 'New review'} description={editing ? 'Corrections are allowed for 7 days after submission.' : 'Score one employee for one month across three dimensions.'} />
      {editId && !editing && <div className="mb-4"><ErrorState message="That review was not found." /></div>}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardContent className="space-y-6 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="employee">Employee</Label>
                <Controller control={control} name="employee_id" render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={!!editing}>
                    <SelectTrigger id="employee" aria-invalid={!!errors.employee_id}><SelectValue placeholder="Select employee" /></SelectTrigger>
                    <SelectContent>{team.map((e) => <SelectItem key={e.id} value={e.id}>{e.full_name} · {e.employee_code}</SelectItem>)}</SelectContent>
                  </Select>
                )} />
                <FieldError message={errors.employee_id?.message} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="month">Review month</Label>
                <Controller control={control} name="review_month" render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={!!editing}>
                    <SelectTrigger id="month"><SelectValue /></SelectTrigger>
                    <SelectContent>{months.map((m) => <SelectItem key={m} value={m}>{formatMonth(m, true)}</SelectItem>)}</SelectContent>
                  </Select>
                )} />
              </div>
            </div>
            {isDuplicate && (
              <div role="alert" className="flex gap-2 rounded-md border border-warning/30 bg-warning-soft p-3 text-sm text-warning"><AlertCircle className="mt-0.5 size-4 shrink-0" />This employee already has a review for {formatMonth(v.review_month, true)}. Choose another month, or edit the existing review from Review history.</div>
            )}

            {DIMENSIONS.map((d) => (
              <Controller key={d.key} control={control} name={d.key} render={({ field }) => (
                <RatingSelector label={d.label} hint={d.hint} levels={d.levels} value={field.value} onChange={field.onChange} error={errors[d.key]?.message} />
              )} />
            ))}

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between"><Label htmlFor="comment">Manager feedback</Label><span className="text-xs text-muted-foreground tabular-nums">{v.manager_comment?.length ?? 0}/2000</span></div>
              <Textarea id="comment" rows={5} placeholder="Be specific: what went well, what to improve, and examples." aria-invalid={!!errors.manager_comment} {...register('manager_comment')} />
              <FieldError message={errors.manager_comment?.message} />
            </div>
            {serverError && <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{serverError}</p>}
            <div className="flex justify-end"><Button type="submit" disabled={isSubmitting || isDuplicate}>{isSubmitting && <Loader2 className="animate-spin" />}{editing ? 'Save changes' : 'Submit review'}</Button></div>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card>
            <CardHeader><CardTitle>Average score</CardTitle><CardDescription>(Output Quality + Attendance + Teamwork) ÷ 3</CardDescription></CardHeader>
            <CardContent>
              {avg === null ? <p className="text-sm text-muted-foreground">Rate all three dimensions to see the result.</p> : (
                <div>
                  <div className="text-4xl font-semibold tabular-nums">{avg.toFixed(2)}<span className="text-base font-normal text-muted-foreground"> / 5</span></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className={cn('h-full rounded-full transition-all', band!.band === 'strong' ? 'bg-success' : band!.band === 'solid' ? 'bg-primary' : 'bg-danger')} style={{ width: `${(avg / 5) * 100}%` }} /></div>
                  <p className="mt-2 text-sm font-medium">{band!.label}</p>
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" />After you submit</CardTitle></CardHeader>
            <CardContent className="text-xs text-muted-foreground">An AI summary of the review is generated and shown to the employee, clearly labelled as AI and separate from your feedback.</CardContent>
          </Card>
        </div>
      </form>
    </>
  )
}
