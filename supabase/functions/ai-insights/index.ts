// Crystal People (Lite) — AI insights Edge Function
// Server-side only: holds the Gemini API key and the service-role key. The browser sends just a JWT.
//
// POST { type: 'review_summary' | 'employee_insights' | 'team_insights', review_id?, employee_id?, force? }
//
// Authorization (enforced here, because this function reads with the service role):
//   review_summary    manager only
//   employee_insights an employee for THEMSELVES only; a manager for any employee
//   team_insights     manager only
import { createClient } from 'npm:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const GEMINI_KEY = Deno.env.get('GEMINI_API_KEY') ?? ''
const MODELS = [...new Set([Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite', 'gemini-3.8-flash'])]

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

type Review = {
  id: string; employee_id: string; review_month: string
  output_quality: number; attendance: number; teamwork: number
  average_score: number; manager_comment: string; created_at: string
}
const DIMS = ['output_quality', 'attendance', 'teamwork'] as const
const DIM_LABEL: Record<(typeof DIMS)[number], string> = { output_quality: 'Output Quality', attendance: 'Attendance', teamwork: 'Teamwork' }
const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null)
const clip = (s: string, n = 400) => (s.length > n ? s.slice(0, n) + '…' : s)
const monthLabel = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })

// ---------------------------------------------------------------- Gemini
const BASE_RULES = `You are an HR analytics assistant inside an internal performance tool.
Rules you must follow:
- Use ONLY the data provided. Never invent scores, dates, events or facts. If data is thin, say so.
- Scores are on a 1-5 scale. Quote numbers exactly as given.
- You provide observations and development suggestions only. Never recommend or imply hiring, firing, promotion, demotion, pay, or disciplinary decisions.
- Be specific, practical and neutral in tone. Do not diagnose personality or health.
- Your output is labelled "AI suggestion" and is separate from the manager's own feedback. Do not speak as the manager.
Respond with JSON only, matching the requested shape.`

const BANNED = /\b(terminat\w*|fire[ds]?|firing|dismiss\w*|lay\s?-?offs?|laid off|demot\w*|promot\w*|salary|raise|disciplin\w*|resign\w*)\b/i

async function callGemini(task: string, data: unknown): Promise<{ result: any; model: string }> {
  if (!GEMINI_KEY) throw new Error('GEMINI_API_KEY is not configured')
  const errs: string[] = []
  let lastErr = 'unknown error'
  for (const model of MODELS) {
    try {
      let res!: Response
      for (let attempt = 0; attempt < 3; attempt++) {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: BASE_RULES }] },
          contents: [{ role: 'user', parts: [{ text: `${task}\n\nDATA (JSON):\n${JSON.stringify(data)}` }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 4096, responseMimeType: 'application/json' },
        }),
        })
        if ((res.status === 503 || res.status === 429) && attempt < 2) { await new Promise((r) => setTimeout(r, 2500 * (attempt + 1))); continue } // transient overload: retry
        break
      }
      if (!res.ok) {
        lastErr = `${model}: HTTP ${res.status}`; errs.push(lastErr)
        continue // try next model (different quota / availability)
      }
      const body = await res.json()
      const text = body?.candidates?.[0]?.content?.parts?.filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('') ?? ''
      if (!text) { lastErr = `${model}: empty response`; errs.push(lastErr); continue }
      const parsed = JSON.parse(text.replace(/^```json\s*|```$/g, '').trim())
      if (BANNED.test(JSON.stringify(parsed))) { lastErr = `${model}: output rejected by safety guardrail`; errs.push(lastErr); continue }
      return { result: parsed, model }
    } catch (e) {
      lastErr = `${model}: ${(e as Error).message}`; errs.push(lastErr)
    }
  }
  throw new Error(errs.length ? errs.join(' | ') : lastErr)
}

const strArr = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).slice(0, max).map((x) => clip(x as string, 500)) : [])
const str = (v: unknown, n = 900) => (typeof v === 'string' ? clip(v.trim(), n) : '')

// ---------------------------------------------------------------- Fallbacks (deterministic, rule-based)
function dimAverages(rs: Review[]) {
  return Object.fromEntries(DIMS.map((d) => [d, avg(rs.map((r) => r[d]))])) as Record<(typeof DIMS)[number], number | null>
}
function extremes(a: Record<string, number | null>) {
  const e = Object.entries(a).filter(([, v]) => v !== null) as [string, number][]
  e.sort((x, y) => y[1] - x[1])
  return { best: e[0], worst: e[e.length - 1] }
}
const TIPS: Record<string, string> = {
  output_quality: 'Agree one concrete quality target for next month (for example a checklist or peer check before hand-off) and review it with your manager mid-month.',
  attendance: 'Talk with your manager about what is making attendance or punctuality difficult and agree a simple plan, such as earlier notice for absences or a fixed start routine.',
  teamwork: 'Pick one recurring task to share with a colleague this month and ask for brief feedback on how the collaboration went.',
}

function fallbackSummary(cur: Review, prev: Review[]) {
  const { best, worst } = extremes(dimAverages([cur]))
  const p = prev[0]
  const trend = p ? (cur.average_score > p.average_score ? `up from ${p.average_score} last review` : cur.average_score < p.average_score ? `down from ${p.average_score} last review` : `unchanged from the last review`) : 'the first review on record'
  return `Average ${cur.average_score}/5 (${trend}). Strongest area: ${DIM_LABEL[best[0] as keyof typeof DIM_LABEL]} (${best[1]}); lowest: ${DIM_LABEL[worst[0] as keyof typeof DIM_LABEL]} (${worst[1]}). Read the manager's written feedback for context.`
}

function fallbackEmployee(rs: Review[]) {
  const sorted = [...rs].sort((a, b) => a.review_month.localeCompare(b.review_month))
  const dims = dimAverages(sorted)
  const { best, worst } = extremes(dims)
  const first = sorted[0], last = sorted[sorted.length - 1]
  const delta = sorted.length > 1 ? Math.round((last.average_score - first.average_score) * 100) / 100 : null
  const trend_note = delta === null ? 'Only one review exists, so no trend can be shown yet.' : `Average moved from ${first.average_score} (${monthLabel(first.review_month)}) to ${last.average_score} (${monthLabel(last.review_month)}), a change of ${delta > 0 ? '+' : ''}${delta}.`
  const weak = Object.entries(dims).filter(([, v]) => v !== null && (v as number) < 3.5).map(([k]) => k)
  const recDims = weak.length ? weak : [worst[0]]
  return {
    analysis: {
      summary: `Across ${sorted.length} review(s) the average is ${avg(sorted.map((r) => r.average_score))}/5. Strongest dimension: ${DIM_LABEL[best[0] as keyof typeof DIM_LABEL]} (${best[1]}). Lowest: ${DIM_LABEL[worst[0] as keyof typeof DIM_LABEL]} (${worst[1]}).`,
      strengths: [`${DIM_LABEL[best[0] as keyof typeof DIM_LABEL]} averages ${best[1]}/5.`],
      focus_areas: [`${DIM_LABEL[worst[0] as keyof typeof DIM_LABEL]} averages ${worst[1]}/5.`],
      trend_note,
      data_note: sorted.length < 3 ? 'Limited history: insights become more reliable with more monthly reviews.' : '',
    },
    recommendations: recDims.slice(0, 3).map((d) => ({ title: `Focus on ${DIM_LABEL[d as keyof typeof DIM_LABEL]}`, action: TIPS[d], based_on: `${DIM_LABEL[d as keyof typeof DIM_LABEL]} average of ${dims[d as keyof typeof dims]}/5` })),
  }
}

function fallbackTeam(stats: any) {
  const d = stats.dimension_averages as Record<string, number | null>
  const { best, worst } = extremes(d)
  const depts = [...stats.departments].sort((a: any, b: any) => a.average - b.average)
  const months: any[] = stats.monthly_trend
  const trend = months.length > 1 ? `Team average moved from ${months[0].average} to ${months[months.length - 1].average} over ${months.length} months.` : 'Only one month of data is available, so no trend can be shown.'
  return {
    headline: `Team average ${stats.overall_average}/5 across ${stats.reviews_in_window} reviews.`,
    trends: [trend],
    gaps: [`${DIM_LABEL[worst[0] as keyof typeof DIM_LABEL]} is the lowest dimension team-wide (${worst[1]}).`],
    attention: [
      ...(stats.needs_attention.length ? [`${stats.needs_attention.length} employee(s) have a latest average below 3.0: ${stats.needs_attention.map((e: any) => e.code).join(', ')}.`] : []),
      ...(stats.pending_this_month > 0 ? [`${stats.pending_this_month} review(s) are still pending for the current month.`] : []),
      ...(depts.length ? [`Lowest department average: ${depts[0].department} (${depts[0].average}).`] : []),
    ],
    positives: [`${DIM_LABEL[best[0] as keyof typeof DIM_LABEL]} is the strongest dimension team-wide (${best[1]}).`, ...(depts.length ? [`Highest department average: ${depts[depts.length - 1].department} (${depts[depts.length - 1].average}).`] : [])],
    data_notes: '',
  }
}

// ---------------------------------------------------------------- helpers
async function fingerprint(x: unknown) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(x)))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32)
}
const reviewForAI = (r: Review) => ({ month: r.review_month.slice(0, 7), output_quality: r.output_quality, attendance: r.attendance, teamwork: r.teamwork, average: r.average_score, manager_comment: clip(r.manager_comment, 600) })

// ---------------------------------------------------------------- handler
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authHeader = req.headers.get('Authorization') ?? ''
  const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } })
  const { data: userData } = await userClient.auth.getUser()
  if (!userData?.user) return json({ error: 'Not signed in' }, 401)

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })
  const { data: me } = await admin.from('employees').select('id, role').eq('id', userData.user.id).maybeSingle()
  if (!me) return json({ error: 'No people record for this account' }, 403)

  let body: any
  try { body = await req.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
  const type = body?.type as string
  const force = body?.force === true

  try {
    // ------------------------------------------------ review summary
    if (type === 'review_summary') {
      if (me.role !== 'manager') return json({ error: 'Managers only' }, 403)
      const { data: review } = await admin.from('performance_reviews').select('*').eq('id', body.review_id).maybeSingle()
      if (!review) return json({ error: 'Review not found' }, 404)
      const { data: prevRows } = await admin.from('performance_reviews').select('*').eq('employee_id', review.employee_id).lt('review_month', review.review_month).order('review_month', { ascending: false }).limit(5)
      const prev = (prevRows ?? []) as Review[]
      let summary: string, source: 'gemini' | 'fallback' = 'gemini', model: string | null = null, notice: string | undefined
      try {
        const out = await callGemini(
          'Write a concise, professional 2-3 sentence summary of this monthly performance review for the employee. Reflect the scores and the manager\'s comment, and mention the change versus previous months only if previous reviews are provided. Shape: {"summary": string}',
          { current_review: reviewForAI(review as Review), previous_reviews: prev.map(reviewForAI) },
        )
        summary = str(out.result.summary, 700)
        if (!summary) throw new Error('empty summary')
        model = out.model
      } catch (e) {
        summary = fallbackSummary(review as Review, prev); source = 'fallback'
        notice = `AI service unavailable (${(e as Error).message}); showing a rule-based summary instead.`
      }
      await admin.from('performance_reviews').update({ ai_summary: summary }).eq('id', review.id)
      await admin.from('ai_insights').insert({ employee_id: review.employee_id, review_id: review.id, insight_type: 'review_summary', content: { summary }, source, model })
      return json({ source, model, content: { summary }, notice })
    }

    // ------------------------------------------------ employee analysis + recommendations
    if (type === 'employee_insights') {
      const employeeId = me.role === 'employee' ? me.id : body.employee_id
      if (me.role === 'employee' && body.employee_id && body.employee_id !== me.id) return json({ error: 'You can only view your own insights' }, 403)
      if (!employeeId) return json({ error: 'employee_id required' }, 400)
      const { data: rows } = await admin.from('performance_reviews').select('*').eq('employee_id', employeeId).order('review_month', { ascending: true }).limit(12)
      const reviews = (rows ?? []) as Review[]
      if (reviews.length === 0) return json({ source: 'none', empty: true, notice: 'No reviews yet. Insights appear once a manager has submitted at least one monthly review.' })

      const input = { reviews: reviews.map(reviewForAI) }
      const fp = await fingerprint(input)
      if (!force) {
        const { data: cached } = await admin.from('ai_insights').select('content, source, model, created_at, data_fingerprint').eq('employee_id', employeeId).eq('insight_type', 'performance_analysis').order('created_at', { ascending: false }).limit(1).maybeSingle()
        const { data: cachedRec } = await admin.from('ai_insights').select('content').eq('employee_id', employeeId).eq('insight_type', 'recommendations').order('created_at', { ascending: false }).limit(1).maybeSingle()
        if (cached && cachedRec && cached.data_fingerprint === fp && cached.source === 'gemini') {
          return json({ source: 'gemini', model: cached.model, cached: true, generated_at: cached.created_at, content: { analysis: cached.content, recommendations: cachedRec.content.items } })
        }
      }
      let analysis: any, recs: any[], source: 'gemini' | 'fallback' = 'gemini', model: string | null = null, notice: string | undefined
      try {
        const out = await callGemini(
          `Analyse this employee's monthly performance history (oldest to newest) across Output Quality, Attendance and Teamwork, using both the scores and the manager comments. Identify genuine strengths, focus areas, and score changes over time. Then give 3 to 5 practical, specific improvement recommendations the employee could act on next month; each must be grounded in the data (cite the score or comment it is based on). If there are fewer than 3 reviews, state that in data_note. Shape: {"summary": string, "strengths": string[], "focus_areas": string[], "trend_note": string, "data_note": string, "recommendations": [{"title": string, "action": string, "based_on": string}]}`,
          input,
        )
        const r = out.result
        recs = (Array.isArray(r.recommendations) ? r.recommendations : []).slice(0, 5).map((x: any) => ({ title: str(x.title, 120), action: str(x.action, 500), based_on: str(x.based_on, 300) })).filter((x: any) => x.title && x.action)
        analysis = { summary: str(r.summary), strengths: strArr(r.strengths, 4), focus_areas: strArr(r.focus_areas, 4), trend_note: str(r.trend_note, 400), data_note: str(r.data_note, 300) }
        if (!analysis.summary || recs.length < 1) throw new Error('incomplete AI response')
        model = out.model
      } catch (e) {
        const fb = fallbackEmployee(reviews)
        analysis = fb.analysis; recs = fb.recommendations; source = 'fallback'
        notice = `AI service unavailable (${(e as Error).message}); showing rule-based insights computed from your scores.`
      }
      const latest = reviews[reviews.length - 1]
      await admin.from('ai_insights').insert([
        { employee_id: employeeId, review_id: latest.id, insight_type: 'performance_analysis', content: analysis, source, model, data_fingerprint: fp },
        { employee_id: employeeId, review_id: latest.id, insight_type: 'recommendations', content: { items: recs }, source, model, data_fingerprint: fp },
      ])
      return json({ source, model, notice, generated_at: new Date().toISOString(), content: { analysis, recommendations: recs } })
    }

    // ------------------------------------------------ team insights (manager)
    if (type === 'team_insights') {
      if (me.role !== 'manager') return json({ error: 'Managers only' }, 403)
      const { data: emps } = await admin.from('employees').select('id, employee_code, department').eq('role', 'employee')
      const since = new Date(); since.setUTCMonth(since.getUTCMonth() - 5); since.setUTCDate(1)
      const { data: rows } = await admin.from('performance_reviews').select('*').gte('review_month', since.toISOString().slice(0, 10)).order('review_month', { ascending: true })
      const reviews = (rows ?? []) as Review[]
      if (!reviews.length || !emps?.length) return json({ source: 'none', empty: true, notice: 'No reviews yet, so there is nothing to analyse.' })

      const byId = new Map(emps.map((e) => [e.id, e]))
      const curMonth = new Date().toISOString().slice(0, 8) + '01'
      const monthly = [...new Set(reviews.map((r) => r.review_month))].map((m) => ({ month: m.slice(0, 7), average: avg(reviews.filter((r) => r.review_month === m).map((r) => r.average_score)), reviews: reviews.filter((r) => r.review_month === m).length }))
      const deptNames = [...new Set(emps.map((e) => e.department))]
      const departments = deptNames.map((dep) => ({ department: dep, average: avg(reviews.filter((r) => byId.get(r.employee_id)?.department === dep).map((r) => r.average_score)) })).filter((d) => d.average !== null)
      const latestBy = new Map<string, Review>()
      for (const r of reviews) latestBy.set(r.employee_id, r) // ascending => last wins
      const latest = [...latestBy.values()].map((r) => ({ code: byId.get(r.employee_id)?.employee_code ?? '?', average: r.average_score, output_quality: r.output_quality, attendance: r.attendance, teamwork: r.teamwork, latest_comment: clip(r.manager_comment, 300) }))
      const stats = {
        employees: emps.length,
        window_months: monthly.length,
        reviews_in_window: reviews.length,
        overall_average: avg(reviews.map((r) => r.average_score)),
        dimension_averages: dimAverages(reviews),
        monthly_trend: monthly,
        departments,
        score_distribution: { below_3: latest.filter((l) => l.average < 3).length, from_3_to_4: latest.filter((l) => l.average >= 3 && l.average < 4).length, at_least_4: latest.filter((l) => l.average >= 4).length },
        pending_this_month: emps.length - reviews.filter((r) => r.review_month === curMonth).length,
        needs_attention: latest.filter((l) => l.average < 3).map((l) => ({ code: l.code, average: l.average })),
        top_performers: [...latest].sort((a, b) => b.average - a.average).slice(0, 3).map((l) => ({ code: l.code, average: l.average })),
        latest_reviews: latest,
      }
      const fp = await fingerprint(stats)
      if (!force) {
        const { data: cached } = await admin.from('ai_insights').select('content, source, model, created_at, data_fingerprint').is('employee_id', null).eq('insight_type', 'team_insights').order('created_at', { ascending: false }).limit(1).maybeSingle()
        if (cached && cached.data_fingerprint === fp && cached.source === 'gemini') return json({ source: 'gemini', model: cached.model, cached: true, generated_at: cached.created_at, content: cached.content })
      }
      let content: any, source: 'gemini' | 'fallback' = 'gemini', model: string | null = null, notice: string | undefined
      try {
        const out = await callGemini(
          `You are advising a manager of a small team. From these aggregated, de-identified statistics (people are referred to by employee code only) and the latest manager comments, write: overall team trends, common performance gaps, areas needing managerial attention, and positive patterns. Refer to individuals only by their code. Do not make decisions about individuals; suggest supportive actions (coaching, check-ins, workload review). Shape: {"headline": string, "trends": string[], "gaps": string[], "attention": string[], "positives": string[], "data_notes": string}. Max 4 items per list.`,
          stats,
        )
        const r = out.result
        content = { headline: str(r.headline, 300), trends: strArr(r.trends, 4), gaps: strArr(r.gaps, 4), attention: strArr(r.attention, 4), positives: strArr(r.positives, 4), data_notes: str(r.data_notes, 300) }
        if (!content.headline) throw new Error('incomplete AI response')
        model = out.model
      } catch (e) {
        content = fallbackTeam(stats); source = 'fallback'
        notice = `AI service unavailable (${(e as Error).message}); showing rule-based insights computed from team data.`
      }
      await admin.from('ai_insights').insert({ employee_id: null, insight_type: 'team_insights', content, source, model, data_fingerprint: fp })
      return json({ source, model, notice, generated_at: new Date().toISOString(), content })
    }

    return json({ error: 'Unknown type' }, 400)
  } catch (e) {
    console.error('ai-insights error', (e as Error).message)
    return json({ error: 'Internal error' }, 500)
  }
})
