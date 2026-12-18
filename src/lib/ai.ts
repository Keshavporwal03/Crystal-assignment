import { supabase } from './supabase'
import type { AIEnvelope, EmployeeInsightContent, TeamInsightContent } from './types'

async function invoke<T>(body: Record<string, unknown>): Promise<AIEnvelope<T>> {
  const { data, error } = await supabase.functions.invoke('ai-insights', { body })
  if (error) {
    // Surface a readable message; the UI shows an error state with a retry button.
    let msg = error.message
    try {
      const ctx = (error as { context?: Response }).context
      if (ctx) msg = (await ctx.json()).error ?? msg
    } catch { /* keep default */ }
    throw new Error(msg)
  }
  return data as AIEnvelope<T>
}

export const generateReviewSummary = (review_id: string) => invoke<{ summary: string }>({ type: 'review_summary', review_id })
export const getEmployeeInsights = (employee_id: string | undefined, force = false) => invoke<EmployeeInsightContent>({ type: 'employee_insights', employee_id, force })
export const getTeamInsights = (force = false) => invoke<TeamInsightContent>({ type: 'team_insights', force })
