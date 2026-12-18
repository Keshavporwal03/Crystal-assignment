import { useAuth } from '@/context/auth'
import { useReviews } from '@/hooks/data'

/** Own reviews, oldest → newest. RLS guarantees only the signed-in employee's rows are returned. */
export function useMyReviews() {
  const { profile } = useAuth()
  const q = useReviews()
  const mine = (q.data ?? []).filter((r) => r.employee_id === profile?.id).sort((a, b) => a.review_month.localeCompare(b.review_month))
  return { ...q, mine, profile }
}
