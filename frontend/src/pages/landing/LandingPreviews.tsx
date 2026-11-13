import liveDot from '../../assets/figma/landing-live-dot.svg'
import connector from '../../assets/figma/landing-set-connector.svg'
import connectorSoft from '../../assets/figma/landing-set-connector-soft.svg'
import shutter from '../../assets/figma/landing-shutter.svg'
import closetCableKnit from '../../assets/landing/closet-cable-knit.png'
import closetCargoSkirt from '../../assets/landing/closet-cargo-skirt.png'
import closetStripeCardigan from '../../assets/landing/closet-stripe-cardigan.webp'
import closetHoodie from '../../assets/landing/closet-hoodie.png'
import closetLeatherJacket from '../../assets/landing/closet-leather-jacket.png'
import closetShirt from '../../assets/landing/closet-shirt.png'
import closetWideJeans from '../../assets/landing/closet-wide-jeans.png'
import closetWideSlacks from '../../assets/landing/closet-wide-slacks.png'
import recOvershirt from '../../assets/landing/rec-overshirt.webp'
import recWideSlacks from '../../assets/landing/rec-wide-slacks.webp'
import styleCasual from '../../assets/landing/style-casual.webp'
import styleClassic from '../../assets/landing/style-classic.webp'
import styleModern from '../../assets/landing/style-modern.webp'
import styleRomantic from '../../assets/landing/style-romantic.webp'
import styleSporty from '../../assets/landing/style-sporty.webp'
import styleStreet from '../../assets/landing/style-street.webp'
import tryonCamera from '../../assets/landing/tryon-camera.webp'
import tryonOutfit01 from '../../assets/landing/tryon-outfit-01.png'
import tryonOutfit02 from '../../assets/landing/tryon-outfit-02.png'
import tryonOutfit03 from '../../assets/landing/tryon-outfit-03.png'
import { cn } from '../../shared/utils/cn'

/*
 * 랜딩 섹션 01~04 의 화면 미리보기 (Figma 01 랜딩 53:435). 실제 기능이 아니라 그림이라 전부 aria-hidden 이다.
 * 실제 카드 컴포넌트(S15P31A104-79)가 나오면 그걸로 바꿀 수 있다.
 */

// 온보딩 코디 사진처럼 3장 이상 고른 모습
const STYLE_CARDS = [
  { label: '클래식', image: styleClassic, selected: true },
  { label: '모던', image: styleModern, selected: true },
  { label: '스포티', image: styleSporty, selected: false },
  { label: '스트릿', image: styleStreet, selected: false },
  { label: '로맨틱', image: styleRomantic, selected: false },
  { label: '캐주얼', image: styleCasual, selected: true },
]

/** 01 취향 수집 — 스타일 카드 3×2 */
export function StyleCardsPreview() {
  return (
    <div aria-hidden className="mx-auto grid w-full max-w-200 grid-cols-3 gap-1">
      {STYLE_CARDS.map((card) => (
        <div
          key={card.label}
          className={cn('p-1.75', card.selected && 'border-2 border-accent p-1.25')}
        >
          <div className="relative aspect-3/4 overflow-hidden bg-placeholder">
            {/* Figma StyleCard 사진 칸은 약 218×290 — 세로 3:4. 보내준 사진도 3:4 라 거의 안 잘린다 */}
            <img
              src={card.image}
              alt=""
              loading="lazy"
              className="absolute inset-0 size-full object-cover"
            />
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
  image,
}: {
  state: SlotState
  category: string
  item: string
  image?: string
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
      <div className={cn('h-18 w-14 shrink-0', state !== 'next' && 'bg-placeholder')}>
        {image && (
          <img
            src={image}
            alt=""
            loading="lazy"
            className="size-full object-cover mix-blend-multiply"
          />
        )}
      </div>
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
          <div className="aspect-[282/356] overflow-hidden bg-placeholder">
            {/* 흰 배경 상품 사진 — multiply 로 회색 칸에 배경을 녹인다 (추천 카드와 같은 방식) */}
            <img
              src={recWideSlacks}
              alt=""
              loading="lazy"
              className="size-full object-cover mix-blend-multiply"
            />
          </div>
        </div>
        <div className="flex flex-col gap-0.5 px-1.75">
          <span className="text-body-small text-fg-secondary">STUDIO N · 와이드 울 슬랙스</span>
          <span className="font-mono text-label-mono-small text-fg-muted uppercase">
            Bottom / Wide
          </span>
        </div>
      </div>
      <div className="flex w-full shrink-0 flex-col sm:w-75">
        <OutfitSlotPreview
          state="filled"
          category="Top"
          item="울 블렌드 오버셔츠"
          image={recOvershirt}
        />
        <SlotConnector />
        <OutfitSlotPreview
          state="current"
          category="Bottom · 선택 중"
          item="와이드 울 슬랙스"
          image={recWideSlacks}
        />
        <SlotConnector soft />
        <OutfitSlotPreview state="next" category="Outer" item="다음 단계" />
      </div>
    </div>
  )
}

// 옷장 8칸. 0 · 3 번(셔츠 · 와이드 슬랙스)을 골라 오른쪽 "내 코디 엮기" 에 올린 모습
const WARDROBE_ITEMS = [
  closetShirt,
  closetCargoSkirt,
  closetHoodie,
  closetWideSlacks,
  closetWideJeans,
  closetStripeCardigan,
  closetLeatherJacket,
  closetCableKnit,
]
const WARDROBE_SELECTED = new Set([0, 3])
const BUILDER_ITEMS = [
  { name: '셔츠', image: closetShirt },
  { name: '와이드 슬랙스', image: closetWideSlacks },
]

/**
 * 옷장 사진. 사진 배경(#F3F2F2 안팎)을 칸 배경과 같게 두고 그대로 얹는다 — multiply 로 섞으면 사진 쪽이 더 어두워져 경계가 보인다.
 * 사진 가장자리에 흰 테두리(최대 9px / 433px)가 있어 정사각 틀에서 6% 키워 잘라낸다
 */
function ClosetImage({ src }: { src: string }) {
  return (
    <div className="flex size-full items-center">
      <div className="aspect-square w-full overflow-hidden">
        <img src={src} alt="" loading="lazy" className="size-full scale-[1.06] object-cover" />
      </div>
    </div>
  )
}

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
          {WARDROBE_ITEMS.map((image, index) => (
            <div
              key={image}
              className={cn(
                'p-0.75',
                WARDROBE_SELECTED.has(index) && 'border-2 border-accent p-px',
              )}
            >
              {/* Figma 옷장 칸 사진은 약 94×120 — 높이 고정 대신 비율로 둬야 넓은 화면에서 옆으로 퍼지지 않는다 */}
              <div className="aspect-[94/120] bg-[#F3F2F2]">
                <ClosetImage src={image} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2 border-line-strong px-4.5 py-5 max-md:border-t md:w-60 md:border-l">
        <span className="text-title-small text-fg">내 코디 엮기</span>
        {BUILDER_ITEMS.map(({ name, image }) => (
          <div
            key={name}
            className="flex h-14.5 items-center gap-2.5 border border-line-strong p-1.5"
          >
            <div className="h-11 w-8 shrink-0 bg-[#F3F2F2]">
              <ClosetImage src={image} />
            </div>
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
      {/* max-md 세로 배치에서는 flex-1(basis 0)이 높이를 접어버려 basis-auto 로 되돌린다 */}
      <div className="relative h-125 min-w-0 flex-1 bg-inverse-raised max-md:basis-auto max-sm:h-80">
        <img src={tryonCamera} alt="" className="absolute inset-0 size-full object-cover" />
        {/* 밝은 사진 위에서 LIVE 표시가 묻히지 않도록 상단만 살짝 어둡게 */}
        <div className="absolute inset-x-0 top-0 h-20 bg-linear-to-b from-inverse/45 to-transparent" />
        <div className="absolute top-4.5 left-4.5 flex items-center gap-2">
          <img src={liveDot} alt="" width={7} height={7} />
          <span className="font-mono text-label-mono text-fg-inverse uppercase">
            Live · 코디 03
          </span>
        </div>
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
        {[
          { name: '코디 01', image: tryonOutfit01 },
          { name: '코디 02', image: tryonOutfit02 },
          { name: '코디 03', image: tryonOutfit03 },
        ].map(({ name, image }, index) => (
          <div
            key={name}
            className={cn(
              'flex items-center gap-2.5 p-2',
              index === 2 ? 'border-[1.5px] border-accent-on-dark' : 'border border-inverse-raised',
            )}
          >
            <img src={image} alt="" className="h-11 w-9 bg-inverse-raised object-cover" />
            <span
              className={cn(
                'text-body-caption',
                index === 2 ? 'text-fg-inverse' : 'text-fg-inverse-muted',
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
