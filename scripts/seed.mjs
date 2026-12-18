// Seeds DEMO data: 1 manager, 20 employees (Supabase Auth users + people records) and ~6 months of reviews.
// Idempotent. Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (never committed, never shipped to the browser).
import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env'); process.exit(1) }
const admin = createClient(url, key, { auth: { persistSession: false } })
const demo = JSON.parse(readFileSync(new URL('../src/data/demo-users.json', import.meta.url), 'utf8'))

// deterministic PRNG so the seed is reproducible
let s = 20261218
const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const pick = (a) => a[Math.floor(rnd() * a.length)]
const clamp = (n) => Math.max(1, Math.min(5, Math.round(n)))

const TXT = {
  output_quality: {
    hi: ['Delivered consistently accurate work with very few corrections.', 'Quality of output was excellent and needed almost no rework.', 'Produced thorough, well-checked work this month.'],
    mid: ['Output met the expected standard, with a few small errors caught in review.', 'Work quality was generally good but occasionally needed a second pass.'],
    lo: ['Several deliverables needed rework before they could be used.', 'Output quality was below the expected standard and errors reached the review stage.'],
  },
  attendance: {
    hi: ['Punctual and reliable throughout the month.', 'Attendance was exemplary and absences were communicated early.'],
    mid: ['Attendance was mostly reliable with one or two late arrivals.', 'Generally dependable; a couple of short-notice absences.'],
    lo: ['There were repeated late arrivals and unplanned absences this month.', 'Attendance was inconsistent and affected shift coverage.'],
  },
  teamwork: {
    hi: ['Actively supported colleagues and communicated clearly across shifts.', 'A positive collaborator who helped unblock others.'],
    mid: ['Cooperated well when asked, though could volunteer help more often.', 'Works well with the immediate team; limited cross-team contact.'],
    lo: ['Communication with the team was limited and handovers were incomplete.', 'Struggled to coordinate with colleagues, which caused friction.'],
  },
}
const band = (n) => (n >= 4 ? 'hi' : n === 3 ? 'mid' : 'lo')
function comment(sc) {
  const dims = ['output_quality', 'attendance', 'teamwork']
  const sorted = [...dims].sort((a, b) => sc[b] - sc[a])
  const best = sorted[0], worst = sorted[2]
  let c = `${pick(TXT[best][band(sc[best])])} ${pick(TXT[worst][band(sc[worst])])}`
  if (sc[worst] <= 3) c += ` Focus for next month: ${worst.replace('_', ' ')}.`
  return c
}

// per-person profile: base level and monthly drift. A few are intentionally lower/rising/falling.
const PROFILE = { 'CG-DEMO-007': [2.3, 0.1], 'CG-DEMO-009': [2.6, -0.1], 'CG-DEMO-015': [2.4, 0.15], 'CG-DEMO-003': [3.0, 0.25], 'CG-DEMO-012': [4.6, 0], 'CG-DEMO-005': [4.2, 0.05], 'CG-DEMO-013': [4.4, -0.1], 'CG-DEMO-018': [3.2, -0.2] }

async function ensureUser(email) {
  const { data, error } = await admin.auth.admin.createUser({ email, password: demo.password, email_confirm: true })
  if (!error) return data.user.id
  if (!/already|registered|exists/i.test(error.message)) throw error
  for (let page = 1; page < 10; page++) {
    const { data: list, error: e2 } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (e2) throw e2
    const u = list.users.find((x) => x.email === email)
    if (u) { await admin.auth.admin.updateUserById(u.id, { password: demo.password, email_confirm: true }); return u.id }
    if (list.users.length < 200) break
  }
  throw new Error('user not found: ' + email)
}

const people = [{ ...demo.manager, role: 'manager' }, ...demo.employees.map((e) => ({ ...e, role: 'employee' }))]
const ids = new Map()
for (const p of people) {
  const id = await ensureUser(p.email)
  ids.set(p.employee_code, id)
  const { error } = await admin.from('employees').upsert({ id, employee_code: p.employee_code, full_name: p.full_name, email: p.email, department: p.department, designation: p.designation, role: p.role, is_demo: true }, { onConflict: 'id' })
  if (error) throw error
}
console.log(`people: ${people.length} (1 manager + ${demo.employees.length} employees)`)

const now = new Date()
const MONTHS = 6
const rows = []
demo.employees.forEach((e, idx) => {
  const [base, drift] = PROFILE[e.employee_code] ?? [3.3 + rnd() * 1.1, (rnd() - 0.4) * 0.15]
  for (let m = MONTHS - 1; m >= 0; m--) {
    const isCurrent = m === 0
    if (isCurrent && idx >= 12) continue // leaves 8 reviews pending for the current month
    const d = new Date(now.getFullYear(), now.getMonth() - m, 1)
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
    const level = base + drift * (MONTHS - 1 - m)
    const sc = { output_quality: clamp(level + (rnd() - 0.5) * 1.6), attendance: clamp(level + (rnd() - 0.5) * 1.6), teamwork: clamp(level + (rnd() - 0.5) * 1.6) }
    const created = isCurrent
      ? new Date(Math.max(d.getTime() + 3600e3, now.getTime() - rnd() * 4 * 86400e3))
      : new Date(d.getFullYear(), d.getMonth() + 1, 2 + Math.floor(rnd() * 4), 9 + Math.floor(rnd() * 8), Math.floor(rnd() * 60))
    rows.push({ employee_id: ids.get(e.employee_code), manager_id: ids.get(demo.manager.employee_code), review_month: month, ...sc, manager_comment: comment(sc), is_demo: true, created_at: created.toISOString() })
  }
})
const { error } = await admin.from('performance_reviews').upsert(rows, { onConflict: 'employee_id,review_month' })
if (error) throw error
console.log(`reviews upserted: ${rows.length}`)
