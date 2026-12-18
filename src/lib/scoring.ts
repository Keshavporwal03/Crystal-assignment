import { z } from 'zod'
import type { Employee, Review } from './types'

export const DIMENSIONS = [
  {
    key: 'output_quality',
    label: 'Output Quality',
    hint: 'Accuracy, completeness and standard of work delivered',
    levels: {
      1: 'Frequently below standard; significant rework needed',
      2: 'Often needs correction; inconsistent quality',
      3: 'Meets the expected standard most of the time',
      4: 'Consistently high quality with few corrections',
      5: 'Exceptional quality; sets the standard for others',
    },
  },
  {
    key: 'attendance',
    label: 'Attendance',
    hint: 'Punctuality, reliability and availability',
    levels: {
      1: 'Frequent unplanned absences or late arrivals',
      2: 'Regular lapses; often unannounced',
      3: 'Generally reliable with occasional lapses',
      4: 'Reliable and punctual; absences communicated early',
      5: 'Exemplary reliability; always available when needed',
    },
  },
  {
    key: 'teamwork',
    label: 'Teamwork',
    hint: 'Collaboration, communication and support for colleagues',
    levels: {
      1: 'Rarely collaborates; communication causes friction',
      2: 'Works mostly alone; limited support for others',
      3: 'Cooperates well when asked',
      4: 'Proactively helps and communicates clearly',
      5: 'Strengthens the whole team; trusted by colleagues',
    },
  },
] as const

export type DimensionKey = (typeof DIMENSIONS)[number]['key']
export const DIM_LABEL = Object.fromEntries(DIMENSIONS.map((d) => [d.key, d.label])) as Record<DimensionKey, string>

export const RATING_WORD: Record<number, string> = { 1: 'Poor', 2: 'Fair', 3: 'Good', 4: 'Very good', 5: 'Excellent' }

export function computeAverage(oq: number, att: number, tw: number): number {
  return Math.round(((oq + att + tw) / 3) * 100) / 100
}

export const mean = (xs: number[]): number | null =>
  xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null

export type Band = 'strong' | 'solid' | 'improve'
export function scoreBand(score: number): { band: Band; label: string } {
  if (score >= 4) return { band: 'strong', label: 'Strong' }
  if (score >= 3) return { band: 'solid', label: 'Meets expectations' }
  return { band: 'improve', label: 'Needs improvement' }
}

// ---- months (review_month is always 'YYYY-MM-01') ----
export function currentMonthStart(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
}
export function lastMonths(count: number, now = new Date()): string[] {
  const out: string[] = []
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`)
  }
  return out
}
export function formatMonth(m: string, long = false): string {
  return new Date(m + 'T00:00:00Z').toLocaleDateString('en-US', { month: long ? 'long' : 'short', year: 'numeric', timeZone: 'UTC' })
}
export function formatDateTime(ts: string): string {
  return new Date(ts).toLocaleString('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}
export const EDIT_WINDOW_DAYS = 7
export function isEditable(r: Review, managerId: string, now = Date.now()): boolean {
  return r.manager_id === managerId && now - new Date(r.created_at).getTime() < EDIT_WINDOW_DAYS * 86400000
}

// ---- validation (mirrors DB constraints) ----
const rating = z.number({ message: 'Select a rating' }).int().min(1, 'Select a rating').max(5, 'Rating must be 1–5')
export const reviewSchema = z.object({
  employee_id: z.string().min(1, 'Choose an employee'),
  review_month: z.string().regex(/^\d{4}-\d{2}-01$/, 'Choose a review month'),
  output_quality: rating,
  attendance: rating,
  teamwork: rating,
  manager_comment: z.string().trim().min(1, 'Feedback is required').max(2000, 'Keep feedback under 2000 characters'),
})
export type ReviewForm = z.infer<typeof reviewSchema>

// ---- aggregation (all inputs come from Supabase rows) ----
export function monthlyTrend(reviews: Review[]) {
  const months = [...new Set(reviews.map((r) => r.review_month))].sort()
  return months.map((m) => {
    const rs = reviews.filter((r) => r.review_month === m)
    return { month: m, label: formatMonth(m), average: mean(rs.map((r) => r.average_score)) ?? 0, count: rs.length }
  })
}
export function dimensionAverages(reviews: Review[]) {
  return DIMENSIONS.map((d) => ({ key: d.key, label: d.label, average: mean(reviews.map((r) => r[d.key])) ?? 0 }))
}
export function latestByEmployee(reviews: Review[]): Map<string, Review> {
  const m = new Map<string, Review>()
  for (const r of [...reviews].sort((a, b) => a.review_month.localeCompare(b.review_month))) m.set(r.employee_id, r)
  return m
}
export function departmentAverages(reviews: Review[], employees: Employee[]) {
  const dept = new Map(employees.map((e) => [e.id, e.department]))
  const names = [...new Set(employees.filter((e) => e.role === 'employee').map((e) => e.department))].sort()
  return names
    .map((name) => {
      const rs = reviews.filter((r) => dept.get(r.employee_id) === name)
      return { department: name, average: mean(rs.map((r) => r.average_score)) ?? 0, reviews: rs.length }
    })
    .filter((d) => d.reviews > 0)
}
export function distribution(latest: Review[]) {
  const buckets = [
    { name: 'Needs improvement', range: '< 3.0', count: latest.filter((r) => r.average_score < 3).length, band: 'improve' as Band },
    { name: 'Meets expectations', range: '3.0 – 3.9', count: latest.filter((r) => r.average_score >= 3 && r.average_score < 4).length, band: 'solid' as Band },
    { name: 'Strong', range: '≥ 4.0', count: latest.filter((r) => r.average_score >= 4).length, band: 'strong' as Band },
  ]
  return buckets
}
