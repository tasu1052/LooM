import { Link, useParams } from 'react-router'
import { OutfitDetail } from '../features/outfit/components/OutfitDetail'
import NotFoundPage from './NotFoundPage'

/**
 * /outfits/:outfitId — 뒤로 가기(← 내 코디)는 왼쪽 위에 둔다. 들어온 곳으로 돌아가는 길이 먼저 보이게.
 * 제목(h1)은 코디를 불러온 뒤 OutfitDetail 이 그린다
 */
export default function OutfitDetailPage() {
  const outfitId = Number(useParams().outfitId)
  if (!Number.isInteger(outfitId) || outfitId <= 0) return <NotFoundPage />
  return (
    // page-frame 과 같은 폭. .page-frame h1(36px) 이 큰 제목을 덮어쓰지 않게 클래스는 쓰지 않는다
    <section className="outfit-detail-page mx-auto max-w-[1120px]">
      <Link
        to="/outfits"
        className="mb-3 inline-flex items-center gap-1.5 text-ui-link text-fg-muted no-underline hover:text-fg"
      >
        <span aria-hidden>←</span> 내 코디
      </Link>
      <OutfitDetail outfitId={outfitId} />
    </section>
  )
}
