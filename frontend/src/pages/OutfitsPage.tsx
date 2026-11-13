import { Link } from 'react-router'
import { ClosetPageTabs } from '../features/closet/components/ClosetPageTabs'
import { OutfitList } from '../features/outfit/components/OutfitList'
import { buttonVariants } from '../shared/ui/buttonVariants'

/** /outfits — 옷장 | 내 코디 페이지 탭 아래 내 코디 목록 (Figma 08) */
export default function OutfitsPage() {
  return (
    <>
      <ClosetPageTabs
        title="나의 코디"
        action={
          <Link
            to="/try-on"
            className={`${buttonVariants({ size: 'md' })} gap-2 no-underline max-md:h-9 max-md:px-4`}
          >
            <span aria-hidden className="size-1.5 rounded-full bg-accent-on-dark" />
            실시간 착장 시작
          </Link>
        }
      />
      <div className="mx-auto mt-8 w-full max-w-[1328px]">
        <OutfitList />
      </div>
    </>
  )
}
