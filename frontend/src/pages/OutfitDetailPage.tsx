import { useParams } from 'react-router'
import { OutfitDetail } from '../features/outfit/components/OutfitDetail'
import { PageFrame } from '../shared/ui/PageFrame'
import NotFoundPage from './NotFoundPage'
export default function OutfitDetailPage() {
  const outfitId = Number(useParams().outfitId)
  if (!Number.isInteger(outfitId) || outfitId <= 0) return <NotFoundPage />
  return (
    <PageFrame title="코디 상세">
      <OutfitDetail outfitId={outfitId} />
    </PageFrame>
  )
}
