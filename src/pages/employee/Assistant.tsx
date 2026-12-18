import { PageHeader } from '@/components/common'
import { EmployeeInsightsPanel } from '@/components/ai'

export default function Assistant() {
  return (
    <>
      <PageHeader title="AI performance assistant" description="Personal insights from your own reviews. Only you and your manager can see your data." />
      <EmployeeInsightsPanel />
    </>
  )
}
