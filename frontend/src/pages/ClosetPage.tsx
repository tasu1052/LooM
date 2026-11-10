import { ClosetEntry } from '../features/closet/components/ClosetEntry'
import { ClosetPageTabs } from '../features/closet/components/ClosetPageTabs'

/** /closet — 옷장 | 내 코디 페이지 탭 아래 옷장 (Figma 07) */
export default function ClosetPage() {
  return (
    <>
      <ClosetPageTabs title="나의 옷장" />
      <ClosetEntry />
    </>
  )
}
