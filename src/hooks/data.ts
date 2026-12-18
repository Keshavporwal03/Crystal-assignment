import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Employee, Review } from '@/lib/types'

/** Managers receive every person; employees receive only themselves (enforced by RLS). */
export function useEmployees() {
  return useQuery({
    queryKey: ['employees'],
    queryFn: async () => {
      const { data, error } = await supabase.from('employees').select('*').order('employee_code')
      if (error) throw error
      return data as Employee[]
    },
  })
}

/** Managers receive every review; employees receive only their own (enforced by RLS). */
export function useReviews() {
  return useQuery({
    queryKey: ['reviews'],
    queryFn: async () => {
      const { data, error } = await supabase.from('performance_reviews').select('*').order('review_month', { ascending: false })
      if (error) throw error
      return data as Review[]
    },
  })
}
