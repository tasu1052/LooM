import { ClosetEntry } from '../features/closet/components/ClosetEntry'
import { PageFrame } from '../shared/ui/PageFrame'
export default function ClosetPage() {
  return (
    <PageFrame title="나의 옷장">
      <ClosetEntry />
    </PageFrame>
  )
}
