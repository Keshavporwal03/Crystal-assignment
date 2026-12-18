export type Role = 'manager' | 'employee'

export interface Employee {
  id: string
  employee_code: string
  full_name: string
  email: string
  department: string
  designation: string
  role: Role
  is_demo: boolean
  created_at: string
}

export interface Review {
  id: string
  employee_id: string
  manager_id: string
  review_month: string // YYYY-MM-01
  output_quality: number
  attendance: number
  teamwork: number
  average_score: number
  manager_comment: string
  ai_summary: string | null
  is_demo: boolean
  created_at: string
  updated_at: string
}

export interface AIEnvelope<T> {
  source: 'gemini' | 'fallback' | 'none'
  model?: string | null
  cached?: boolean
  empty?: boolean
  notice?: string
  generated_at?: string
  content?: T
}

export interface EmployeeInsightContent {
  analysis: { summary: string; strengths: string[]; focus_areas: string[]; trend_note: string; data_note: string }
  recommendations: { title: string; action: string; based_on: string }[]
}

export interface TeamInsightContent {
  headline: string
  trends: string[]
  gaps: string[]
  attention: string[]
  positives: string[]
  data_notes: string
}
