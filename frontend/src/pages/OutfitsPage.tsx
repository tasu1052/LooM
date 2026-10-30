import { OutfitList } from '../features/outfit/components/OutfitList'
import { PageFrame } from '../shared/ui/PageFrame'
export default function OutfitsPage() {
  return (
    <PageFrame title="나의 코디">
      <OutfitList />
    </PageFrame>
  )
}
