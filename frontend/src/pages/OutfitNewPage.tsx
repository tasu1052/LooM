import { OutfitBuilder } from '../features/outfit/components/OutfitBuilder'
import { PageFrame } from '../shared/ui/PageFrame'
export default function OutfitNewPage() {
  return (
    <PageFrame title="코디 만들기">
      <OutfitBuilder />
    </PageFrame>
  )
}
