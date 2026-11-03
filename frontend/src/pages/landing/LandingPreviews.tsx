import liveDot from '../../assets/figma/landing-live-dot.svg'
import connector from '../../assets/figma/landing-set-connector.svg'
import connectorSoft from '../../assets/figma/landing-set-connector-soft.svg'
import shutter from '../../assets/figma/landing-shutter.svg'
import { cn } from '../../shared/utils/cn'

/*
 * 랜딩 섹션 01~04 의 화면 미리보기 (Figma 01 랜딩 53:435). 실제 기능이 아니라 그림이라 전부 aria-hidden 이다.
 * 실제 카드 컴포넌트(S15P31A104-79)가 나오면 그걸로 바꿀 수 있다.
 */

const STYLE_CARDS = [
  { label: '캐주얼', selected: false },
  { label: '스트릿', selected: false },
  { label: '미니멀', selected: true },
  { label: '클래식', selected: true },
  { label: '스포티', selected: false },
  { label: '모던', selected: true },
]

/** 01 취향 수집 — 스타일 카드 3×2 */
export function StyleCardsPreview() {
  return (
    <div aria-hidden className="grid w-full grid-cols-3 gap-1">
      {STYLE_CARDS.map((card) => (
        <div
          key={card.label}
          className={cn('p-1.75', card.selected && 'border-2 border-accent p-1.25')}
        >
          <div className="relative aspect-[282/290] bg-placeholder">
            {card.selected && (
              <span className="absolute top-4 right-4 font-mono text-label-mono-small text-fg-accent uppercase max-sm:hidden">
                Selected
              </span>
            )}
            <span className="absolute bottom-4 left-4 bg-surface px-3 py-1 text-ui-tag text-fg max-sm:bottom-2 max-sm:left-2 max-sm:px-2">
              {card.label}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

type SlotState = 'filled' | 'current' | 'next'

function OutfitSlotPreview({
  state,
  category,
  item,
}: {
  state: SlotState
  category: string
  item: string
}) {
  return (
    <div
      className={cn(
        'flex h-23.5 items-center gap-4 py-2.5 pr-4 pl-2.5',
        state === 'filled' && 'border border-line-strong bg-surface',
        state === 'current' && 'border-2 border-accent bg-surface',
        state === 'next' && 'border border-dashed border-line text-fg-muted',
      )}
    >
      <div className={cn('h-18 w-14 shrink-0', state !== 'next' && 'bg-placeholder')} />
      <div className="flex min-w-0 flex-col gap-1">
        <span
          className={cn(
            'font-mono text-label-mono-small uppercase',
            state === 'filled' && 'text-fg-muted',
            state === 'current' && 'text-fg-accent',
          )}
        >
          {category}
        </span>
        <span className={cn('text-ui-item-name', state !== 'next' && 'text-fg')}>{item}</span>
      </div>
    </div>
  )
}

function SlotConnector({ soft = false }: { soft?: boolean }) {
  // Figma 는 가로 22px 선을 90° 돌려 세웠다. 같은 그림을 세로로 돌려 슬롯 썸네일 가운데(36px)에 둔다
  return (
    <div className="relative h-5.5">
      <img
        src={soft ? connectorSoft : connector}
        alt=""
        width={22}
        height={soft ? 1 : 2}
        className="absolute top-2.5 left-6.25 rotate-90"
      />
    </div>
  )
}

/** 02 AI 추천 — 상품 카드 + 단계별 세트 슬롯 */
export function SetFlowPreview() {
  return (
    <div
      aria-hidden
      className="flex w-full items-center gap-4 max-sm:flex-col max-sm:items-stretch"
    >
      <div className="flex w-full max-w-100 flex-col gap-1.5">
        <div className="border-2 border-accent p-1.75">
          <div className="aspect-[282/356] bg-placeholder" />
        </div>
        <div className="flex flex-col gap-0.5 px-1.75">
          <span className="text-body-small text-fg-secondary">STUDIO N · 와이드 울 슬랙스</span>
          <span className="font-mono text-label-mono-small text-fg-muted uppercase">
            Bottom / Wide
          </span>
        </div>
      </div>
      <div className="flex w-full shrink-0 flex-col sm:w-75">
        <OutfitSlotPreview state="filled" category="Top" item="울 블렌드 오버셔츠" />
        <SlotConnector />
        <OutfitSlotPreview state="current" category="Bottom · 선택 중" item="와이드 울 슬랙스" />
        <SlotConnector soft />
        <OutfitSlotPreview state="next" category="Outer" item="다음 단계" />
      </div>
    </div>
  )
}

const WARDROBE_SELECTED = new Set([0, 3])

/** 03 옷장 · 코디 — 옷장 그리드 + 코디 작업대 */
export function WardrobePreview() {
  return (
    <div aria-hidden className="flex w-full border border-line-strong bg-surface max-md:flex-col">
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
        <div className="flex gap-6 border-b border-line-subtle">
          <span className="border-b-2 border-line-strong pb-2.5 text-ui-nav-active text-fg">
            옷장
          </span>
          <span className="flex items-end gap-1 pb-2.5 text-ui-nav text-fg-muted">
            내 코디
            <span className="font-mono text-label-mono uppercase">3</span>
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: 8 }, (_, index) => (
            <div
              key={index}
              className={cn(
                'p-0.75',
                WARDROBE_SELECTED.has(index) && 'border-2 border-accent p-px',
              )}
            >
              <div className="h-30 bg-placeholder max-sm:h-20" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2 border-line-strong px-4.5 py-5 max-md:border-t md:w-60 md:border-l">
        <span className="text-title-small text-fg">내 코디 엮기</span>
        {['오버셔츠', '와이드 슬랙스'].map((name) => (
          <div
            key={name}
            className="flex h-14.5 items-center gap-2.5 border border-line-strong p-1.5"
          >
            <div className="h-11 w-8 bg-placeholder" />
            <span className="text-body-caption text-fg">{name}</span>
          </div>
        ))}
        <div className="flex h-14.5 items-center border border-dashed border-accent p-1.5">
          <span className="text-body-caption text-fg-accent">아우터를 골라주세요</span>
        </div>
        <div className="bg-inverse py-2.5 text-center text-ui-button-small text-fg-inverse">
          내 코디에 저장
        </div>
      </div>
    </div>
  )
}

/** 04 실시간 착장 — 카메라 화면 + 내 코디 목록 */
export function TryOnPreview() {
  return (
    <div aria-hidden className="flex w-full border border-inverse-raised max-md:flex-col">
      <div className="relative h-125 min-w-0 flex-1 bg-inverse-raised max-sm:h-80">
        <div className="absolute top-4.5 left-4.5 flex items-center gap-2">
          <img src={liveDot} alt="" width={7} height={7} />
          <span className="font-mono text-label-mono text-fg-inverse uppercase">
            Live · 코디 01
          </span>
        </div>
        <span className="absolute top-1/2 left-1/2 -translate-1/2 font-mono text-label-mono text-fg-muted uppercase">
          Camera feed
        </span>
        <img
          src={shutter}
          alt=""
          width={53.5}
          height={53.5}
          className="absolute bottom-4.5 left-1/2 -translate-x-1/2"
        />
      </div>
      <div className="flex shrink-0 flex-col gap-2.5 px-3.5 py-4.5 md:w-55">
        <span className="font-mono text-label-mono-small text-fg-inverse-muted uppercase">
          My outfits
        </span>
        {['코디 01', '코디 02', '코디 03'].map((name, index) => (
          <div
            key={name}
            className={cn(
              'flex items-center gap-2.5 p-2',
              index === 0 ? 'border-[1.5px] border-accent-on-dark' : 'border border-inverse-raised',
            )}
          >
            <div className="h-11 w-9 bg-inverse-raised" />
            <span
              className={cn(
                'text-body-caption',
                index === 0 ? 'text-fg-inverse' : 'text-fg-inverse-muted',
              )}
            >
              {name}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
