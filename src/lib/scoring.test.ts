import { describe, expect, it } from 'vitest'
import { computeAverage, currentMonthStart, distribution, formatMonth, isEditable, lastMonths, mean, monthlyTrend, reviewSchema, scoreBand } from './scoring'
import type { Review } from './types'

const base = { employee_id: 'e1', review_month: '2026-11-01', output_quality: 4, attendance: 5, teamwork: 3, manager_comment: 'Solid month.' }
const rev = (o: Partial<Review>): Review => ({ id: 'r', employee_id: 'e1', manager_id: 'm', review_month: '2026-11-01', output_quality: 3, attendance: 3, teamwork: 3, average_score: 3, manager_comment: 'x', ai_summary: null, is_demo: true, created_at: new Date().toISOString(), updated_at: '', ...o })

describe('computeAverage', () => {
  it('averages three scores to 2 decimals', () => {
    expect(computeAverage(4, 5, 3)).toBe(4)
    expect(computeAverage(4, 4, 5)).toBe(4.33)
    expect(computeAverage(1, 1, 2)).toBe(1.33)
  })
})
describe('scoreBand', () => {
  it('maps thresholds', () => {
    expect(scoreBand(4).band).toBe('strong')
    expect(scoreBand(3.99).band).toBe('solid')
    expect(scoreBand(3).band).toBe('solid')
    expect(scoreBand(2.99).band).toBe('improve')
  })
})
describe('reviewSchema', () => {
  it('accepts a valid review', () => expect(reviewSchema.safeParse(base).success).toBe(true))
  it('rejects missing rating', () => expect(reviewSchema.safeParse({ ...base, teamwork: undefined }).success).toBe(false))
  it('rejects out-of-range ratings', () => {
    expect(reviewSchema.safeParse({ ...base, attendance: 0 }).success).toBe(false)
    expect(reviewSchema.safeParse({ ...base, attendance: 6 }).success).toBe(false)
    expect(reviewSchema.safeParse({ ...base, attendance: 3.5 }).success).toBe(false)
  })
  it('rejects empty / whitespace feedback', () => {
    expect(reviewSchema.safeParse({ ...base, manager_comment: '' }).success).toBe(false)
    expect(reviewSchema.safeParse({ ...base, manager_comment: '   ' }).success).toBe(false)
  })
  it('rejects a non first-of-month date', () => expect(reviewSchema.safeParse({ ...base, review_month: '2026-11-15' }).success).toBe(false))
})
describe('months', () => {
  it('lists months newest first', () => expect(lastMonths(3, new Date(2026, 0, 20))).toEqual(['2026-01-01', '2025-12-01', '2025-11-01']))
  it('current month start', () => expect(currentMonthStart(new Date(2026, 11, 18))).toBe('2026-12-01'))
  it('formats', () => expect(formatMonth('2026-12-01')).toBe('Dec 2026'))
})
describe('aggregation', () => {
  it('mean handles empty', () => expect(mean([])).toBeNull())
  it('monthlyTrend orders and averages', () => {
    const t = monthlyTrend([rev({ review_month: '2026-11-01', average_score: 4 }), rev({ review_month: '2026-10-01', average_score: 2 }), rev({ review_month: '2026-11-01', average_score: 3 })])
    expect(t.map((x) => x.month)).toEqual(['2026-10-01', '2026-11-01'])
    expect(t[1].average).toBe(3.5)
  })
  it('distribution buckets', () => {
    const d = distribution([rev({ average_score: 2 }), rev({ average_score: 3.5 }), rev({ average_score: 4.67 })])
    expect(d.map((b) => b.count)).toEqual([1, 1, 1])
  })
})
describe('isEditable', () => {
  it('only within 7 days and for the author', () => {
    expect(isEditable(rev({}), 'm')).toBe(true)
    expect(isEditable(rev({}), 'other')).toBe(false)
    expect(isEditable(rev({ created_at: new Date(Date.now() - 8 * 86400000).toISOString() }), 'm')).toBe(false)
  })
})
