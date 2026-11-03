import { RecommendEntry } from '../features/recommend/components/RecommendEntry'
import { PageFrame } from '../shared/ui/PageFrame'
export default function RecommendPage() {
  return (
    <PageFrame title="나에게 어울리는 옷">
      <RecommendEntry />
    </PageFrame>
  )
}
