// Integration tests against the live Supabase project: constraints, RLS, data isolation, AI function authorization.
// Needs .env: SUPABASE_URL, VITE_SUPABASE_ANON_KEY (or SUPABASE_ANON_KEY), SUPABASE_SERVICE_ROLE_KEY
import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL
const anon = process.env.VITE_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY
const svc = process.env.SUPABASE_SERVICE_ROLE_KEY
const demo = JSON.parse(readFileSync(new URL('../src/data/demo-users.json', import.meta.url), 'utf8'))
const admin = createClient(url, svc, { auth: { persistSession: false } })
const mk = async (email) => { const c = createClient(url, anon, { auth: { persistSession: false } }); const { error } = await c.auth.signInWithPassword({ email, password: demo.password }); if (error) throw error; return c }

let pass = 0, fail = 0
const t = async (name, fn) => { try { await fn(); pass++; console.log('PASS', name) } catch (e) { fail++; console.log('FAIL', name, '-', e.message) } }
const ok = (c, m) => { if (!c) throw new Error(m) }

const mgr = await mk(demo.manager.email)
const e1 = await mk(demo.employees[0].email)
const e2 = await mk(demo.employees[1].email)
const anonC = createClient(url, anon, { auth: { persistSession: false } })
const { data: me1 } = await e1.from('employees').select('*').single()
const { data: me2 } = await e2.from('employees').select('*').single()
const { data: mgrRow } = await mgr.from('employees').select('*').eq('email', demo.manager.email).single()
// a month with no seeded review: two years ago is allowed (past) and never seeded
const TEST_MONTH = '2024-01-01'
await admin.from('performance_reviews').delete().eq('review_month', TEST_MONTH)

await t('invalid login is rejected', async () => { const c = createClient(url, anon); const { error } = await c.auth.signInWithPassword({ email: demo.manager.email, password: 'wrong' }); ok(error, 'expected error') })
await t('anonymous user cannot read employees', async () => { const { data, error } = await anonC.from('employees').select('*'); ok(error || data.length === 0, 'anon read rows') })
await t('anonymous user cannot read reviews', async () => { const { data, error } = await anonC.from('performance_reviews').select('*'); ok(error || data.length === 0, 'anon read rows') })
await t('manager sees all 21 people', async () => { const { data } = await mgr.from('employees').select('id'); ok(data.length === 21, `got ${data.length}`) })
await t('employee sees only own people record', async () => { const { data } = await e1.from('employees').select('id'); ok(data.length === 1 && data[0].id === me1.id, `got ${data.length}`) })
await t('employee sees only own reviews', async () => { const { data } = await e1.from('performance_reviews').select('employee_id'); ok(data.length > 0 && data.every((r) => r.employee_id === me1.id), 'leak') })
await t('employee cannot read another employee reviews by id', async () => { const { data } = await e1.from('performance_reviews').select('*').eq('employee_id', me2.id); ok(data.length === 0, 'leak') })
await t('manager sees all reviews', async () => { const { data } = await mgr.from('performance_reviews').select('employee_id'); ok(new Set(data.map((r) => r.employee_id)).size === 20, 'not all employees') })
await t('employee cannot insert a review', async () => { const { error } = await e1.from('performance_reviews').insert({ employee_id: me2.id, manager_id: me1.id, review_month: TEST_MONTH, output_quality: 5, attendance: 5, teamwork: 5, manager_comment: 'x' }); ok(error, 'insert allowed') })
await t('employee cannot update own review score', async () => { const { data } = await e1.from('performance_reviews').update({ teamwork: 5 }).eq('employee_id', me1.id).select(); ok(!data || data.length === 0, 'update allowed') })
await t('employee cannot delete reviews', async () => { const { data } = await e1.from('performance_reviews').delete().eq('employee_id', me1.id).select(); ok(!data || data.length === 0, 'delete allowed') })
await t('manager cannot delete reviews (append-only)', async () => { const { data } = await mgr.from('performance_reviews').delete().eq('employee_id', me1.id).select(); ok(!data || data.length === 0, 'delete allowed') })
await t('employee cannot modify people records', async () => { const { data } = await e1.from('employees').update({ role: 'manager' }).eq('id', me1.id).select(); ok(!data || data.length === 0, 'update allowed') })

let created
const base = { employee_id: me1.id, manager_id: mgrRow.id, review_month: TEST_MONTH, output_quality: 4, attendance: 5, teamwork: 3, manager_comment: 'Integration test review' }
await t('manager can create a review; average computed by DB', async () => { const { data, error } = await mgr.from('performance_reviews').insert(base).select().single(); ok(!error, error?.message); created = data; ok(Number(data.average_score) === 4, `avg ${data.average_score}`) })
await t('duplicate employee/month is rejected (unique)', async () => { const { error } = await mgr.from('performance_reviews').insert(base); ok(error?.code === '23505', error?.code) })
await t('rating 0 rejected', async () => { const { error } = await mgr.from('performance_reviews').insert({ ...base, review_month: '2024-02-01', teamwork: 0 }); ok(error?.code === '23514', error?.code) })
await t('rating 6 rejected', async () => { const { error } = await mgr.from('performance_reviews').insert({ ...base, review_month: '2024-02-01', attendance: 6 }); ok(error?.code === '23514', error?.code) })
await t('empty / whitespace comment rejected', async () => { const { error } = await mgr.from('performance_reviews').insert({ ...base, review_month: '2024-02-01', manager_comment: '   ' }); ok(error?.code === '23514', error?.code) })
await t('non first-of-month date rejected', async () => { const { error } = await mgr.from('performance_reviews').insert({ ...base, review_month: '2024-02-15' }); ok(error?.code === '23514', error?.code) })
await t('future month rejected', async () => { const { error } = await mgr.from('performance_reviews').insert({ ...base, review_month: '2099-01-01' }); ok(error, 'allowed') })
await t('unknown employee_id rejected (FK)', async () => { const { error } = await mgr.from('performance_reviews').insert({ ...base, review_month: '2024-02-01', employee_id: crypto.randomUUID() }); ok(error, 'allowed') })
await t('manager_id spoofing rejected (RLS)', async () => { const { error } = await mgr.from('performance_reviews').insert({ ...base, review_month: '2024-02-01', manager_id: me2.id }); ok(error, 'allowed') })
await t('client cannot inject ai_summary on insert', async () => { const { data } = await mgr.from('performance_reviews').insert({ ...base, review_month: '2024-03-01', ai_summary: 'forged' }).select().single(); ok(data && data.ai_summary === null, 'summary kept'); await admin.from('performance_reviews').delete().eq('id', data.id) })
await t('manager can edit own review in window; ai_summary protected', async () => { const { data, error } = await mgr.from('performance_reviews').update({ teamwork: 5, ai_summary: 'forged' }).eq('id', created.id).select().single(); ok(!error, error?.message); ok(data.teamwork === 5 && data.ai_summary === null, 'bad update') })
await t('employee/month of a review cannot be reassigned', async () => { const { error } = await mgr.from('performance_reviews').update({ employee_id: me2.id }).eq('id', created.id); ok(error, 'allowed') })
await t('manager cannot edit review older than 7 days', async () => { const { data } = await mgr.from('performance_reviews').update({ teamwork: 1 }).eq('employee_id', me1.id).lt('created_at', new Date(Date.now() - 8 * 864e5).toISOString()).select(); ok(!data || data.length === 0, 'edited old review') })
await t('employee reads own ai_insights only', async () => { const { data } = await e1.from('ai_insights').select('employee_id'); ok((data ?? []).every((r) => r.employee_id === me1.id), 'leak') })
await t('client cannot write ai_insights', async () => { const { error } = await mgr.from('ai_insights').insert({ insight_type: 'team_insights', content: {} }); ok(error, 'allowed') })
await t('anonymous cannot call AI function', async () => { const r = await fetch(`${url}/functions/v1/ai-insights`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: anon }, body: JSON.stringify({ type: 'team_insights' }) }); ok(r.status === 401, `status ${r.status}`) })
await t('employee cannot request team insights', async () => { const { error, data } = await e1.functions.invoke('ai-insights', { body: { type: 'team_insights' } }); ok(error || data?.error, 'allowed') })
await t('employee cannot request another employee insights', async () => { const { error, data } = await e1.functions.invoke('ai-insights', { body: { type: 'employee_insights', employee_id: me2.id } }); ok(error || data?.error, 'allowed') })
await t('employee cannot generate review summaries', async () => { const { error, data } = await e1.functions.invoke('ai-insights', { body: { type: 'review_summary', review_id: created.id } }); ok(error || data?.error, 'allowed') })

await admin.from('performance_reviews').delete().eq('review_month', TEST_MONTH)
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
