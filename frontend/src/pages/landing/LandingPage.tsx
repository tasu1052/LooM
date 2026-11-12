import type { ReactNode } from 'react'
import { Link } from 'react-router'
import heroLine from '../../assets/figma/landing-hero-line.svg'
import { buttonVariants } from '../../shared/ui/buttonVariants'
import { Logo } from '../../shared/ui/Logo'
import { cn } from '../../shared/utils/cn'
import { SetFlowPreview, StyleCardsPreview, TryOnPreview, WardrobePreview } from './LandingPreviews'
import { RopeCanvas } from './RopeCanvas'

/*
 * 랜딩 (S15P31A104-88, Figma 01 랜딩 53:435). 비로그인으로 / 에 들어오면 보인다 — 로그인 상태는 LandingGate 가 홈으로 보낸다.
 * API 호출 없음. 섹션 순서 · 문구는 목업 그대로.
 */

const ANCHORS = [
  { href: '#taste', label: 'Taste' },
  { href: '#recommend', label: 'Recommend' },
  { href: '#wardrobe', label: 'Wardrobe' },
  { href: '#try-on', label: 'Try-on' },
]

const FEATURES = [
  { no: '01', title: '취향 수집', desc: '스타일 · 체형 · 퍼스널 컬러' },
  { no: '02', title: 'AI 추천', desc: '단벌, 또는 한 세트' },
  { no: '03', title: '옷장 · 코디', desc: '담은 옷으로 바로 조합' },
  { no: '04', title: '실시간 착장', desc: '카메라로 입어보기' },
]

const TASTE_STEPS = [
  '끌리는 옷 골라 선호 스타일 찾기',
  '성별 · 연령대 · 키/몸무게 · 선호 핏',
  '얼굴 사진으로 퍼스널 컬러 진단',
]

// cn 으로 감싸야 기본 border-transparent 와 secondary 의 border 색이 정리된다 (Button 과 같은 방식)
const startLink = cn(buttonVariants({ variant: 'primary' }))
const secondaryLink = cn(buttonVariants({ variant: 'secondary' }))

export default function LandingPage() {
  return (
    <div className="min-h-svh overflow-x-clip bg-page text-fg">
      <LandingHeader />
      <main>
        <Hero />
        <FeatureStrip />
        <FeatureSection
          id="taste"
          no="01"
          label="Taste — 취향 수집"
          title={['끌리는 옷과 내 얼굴로,', '나만의 실타래를.']}
          body="마음에 드는 옷을 고르면 LooM이 스타일을 읽어요. 성별·연령대·선호 핏으로 실루엣을 맞추고, 얼굴 사진으로 퍼스널 컬러를 진단해 어울리는 명도와 채도까지 엮습니다."
          preview={<StyleCardsPreview />}
        >
          <ol className="m-0 list-none border-t border-line-strong p-0">
            {TASTE_STEPS.map((step, index) => (
              <li
                key={step}
                className="flex items-center justify-between gap-4 border-b border-line-subtle py-3"
              >
                <span className="text-body-small text-fg">{step}</span>
                <span className="shrink-0 font-mono text-label-mono-small text-fg-muted uppercase">
                  Step 0{index + 1}
                </span>
              </li>
            ))}
          </ol>
        </FeatureSection>
        {/* 01 · 02 는 둘 다 흰 배경이라 띠로 구분한다 */}
        <div aria-hidden className="h-8 bg-sunken" />
        <FeatureSection
          id="recommend"
          no="02"
          label="Recommend — AI 추천"
          title={['한 벌씩, 또는', '입는 순서대로 한 세트.']}
          body="마음에 드는 옷을 한 벌씩 발견하는 단벌 추천. 상의를 고르면 어울리는 하의, 그다음 아우터까지 이어 추천하는 단계별 세트 추천."
          preview={<SetFlowPreview />}
          previewFirst
        />
        <FeatureSection
          id="wardrobe"
          no="03"
          label="Wardrobe — 옷장 · 코디"
          title={['담은 옷으로,', '그 자리에서 코디까지.']}
          body="추천에서 고른 옷과 세트는 옷장에 담겨요. 옷장에서 단품을 골라 오른쪽 작업대에 올리면 바로 내 코디가 됩니다."
          preview={<WardrobePreview />}
          tone="sunken"
        />
        <FeatureSection
          id="try-on"
          no="04"
          label="Live try-on — 실시간 착장"
          title={['카메라 앞에서,', '내 코디를 바로 입어보기.']}
          body="카메라를 연결하고 내 코디를 끌어다 놓으면 실시간으로 나에게 입혀져요. 옆의 코디를 넘기며 바로 비교해 보세요."
          preview={<TryOnPreview />}
          previewFirst
          tone="inverse"
        />
        <ClosingCta />
      </main>
      <LandingFooter />
    </div>
  )
}

function LandingHeader() {
  return (
    <header className="flex h-19 items-center border-b border-line-strong px-5 lg:px-14">
      <div className="flex flex-1 items-center">
        <Link to="/" aria-label="Loom 홈" className="inline-flex no-underline">
          <Logo />
        </Link>
      </div>
      <nav aria-label="서비스 소개" className="max-lg:hidden">
        <ul className="m-0 flex list-none gap-10 p-0">
          {ANCHORS.map((anchor) => (
            <li key={anchor.href}>
              <a
                href={anchor.href}
                className="text-ui-landing-nav text-fg uppercase no-underline hover:text-fg-accent"
              >
                {anchor.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex flex-1 items-center justify-end gap-7">
        <Link
          to="/login"
          className="text-ui-landing-nav text-fg uppercase no-underline hover:text-fg-accent"
        >
          Log in
        </Link>
        <Link
          to="/signup"
          className="bg-inverse px-5 py-2.75 text-ui-landing-nav text-fg-inverse uppercase no-underline hover:bg-primary-hover"
        >
          Start
        </Link>
      </div>
    </header>
  )
}

function Hero() {
  // 그리드 트랙 최소값은 0 — 캔버스의 aspect-[800/640]이 fr 배분을 밀어내
  // 1024~1280px에서 텍스트 컬럼이 눌리고 CTA가 아래 스트립과 겹친다 (S15P31A104-137)
  return (
    <section
      aria-labelledby="landing-hero-title"
      className="grid border-b border-line-strong lg:grid-cols-[minmax(0,640fr)_minmax(0,800fr)]"
    >
      <div className="flex flex-col justify-center gap-7 px-5 py-14 lg:py-18 lg:pr-0 lg:pl-14">
        <p className="m-0 flex items-center gap-3.5">
          <span className="font-mono text-label-mono text-fg-accent uppercase">
            ● AI Personal Stylist
          </span>
          <img src={heroLine} alt="" width={48} height={1} />
          <span className="font-mono text-label-mono text-fg-muted uppercase">N° 001</span>
        </p>
        <h1
          id="landing-hero-title"
          className="m-0 font-display text-display-card sm:text-display-panel xl:text-display-hero"
        >
          Your <em className="italic">taste</em>,
          <br />
          woven together.
        </h1>
        <div className="flex flex-col gap-3">
          <p className="m-0 text-heading-sub text-fg">취향을 엮어, 하나의 스타일로.</p>
          <p className="m-0 max-w-105 text-body-default text-fg-secondary">
            스타일 카드 몇 장이면 충분해요. 고른 취향이 한 가닥씩 엮여, 추천부터 옷장, 착장까지
            하나의 스타일로 이어집니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/signup" className={startLink}>
            내 취향 엮기 시작
          </Link>
          <a href="#features" className={secondaryLink}>
            무엇을 할 수 있나요
          </a>
        </div>
      </div>
      <div
        aria-hidden
        className="relative aspect-[800/640] overflow-clip border-line-subtle max-lg:border-t max-md:hidden lg:border-l"
      >
        {/* 모바일(768 미만)에서는 밧줄을 숨긴다. 안 보이면 IntersectionObserver 가 그리기도 멈춘다 */}
        <RopeCanvas />
        <span className="pointer-events-none absolute bottom-5 left-6 font-mono text-label-mono-small text-fg-muted uppercase">
          ↕ Hover · Click to weave
        </span>
        <span className="pointer-events-none absolute right-8 bottom-5 font-mono text-label-mono-small text-fg-accent uppercase">
          One style ↓
        </span>
      </div>
    </section>
  )
}

function FeatureStrip() {
  return (
    <section
      id="features"
      aria-label="LooM 으로 할 수 있는 일"
      className="border-b border-line-strong"
    >
      <ul className="m-0 grid list-none grid-cols-2 p-0 lg:grid-cols-4">
        {FEATURES.map((feature, index) => (
          <li
            key={feature.no}
            className={cn(
              'flex items-center gap-5 border-line-subtle px-5 py-6 lg:py-8 lg:pr-8',
              index === 0 ? 'lg:pl-14' : 'lg:pl-8',
              index < FEATURES.length - 1 && 'lg:border-r',
              index % 2 === 0 && 'max-lg:border-r',
              index < 2 && 'max-lg:border-b',
            )}
          >
            <span className="font-display text-display-number-italic text-fg italic">
              {feature.no}
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-title-small text-fg">{feature.title}</span>
              <span className="text-body-caption text-fg-muted">{feature.desc}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

type FeatureSectionProps = {
  id: string
  no: string
  label: string
  title: [string, string]
  body: string
  preview: ReactNode
  /** 넓은 화면에서 미리보기를 왼쪽에 둔다 (02 · 04) */
  previewFirst?: boolean
  tone?: 'page' | 'sunken' | 'inverse'
  children?: ReactNode
}

function FeatureSection({
  id,
  no,
  label,
  title,
  body,
  preview,
  previewFirst = false,
  tone = 'page',
  children,
}: FeatureSectionProps) {
  const inverse = tone === 'inverse'
  const titleId = `landing-${id}-title`
  return (
    // 넓은 화면에서도 내용 폭은 글 520 + 간격 96 + 미리보기 최대 960 = 1576px 로 두고 가운데 정렬 (배경은 끝까지).
    // 미리보기가 왼쪽인 섹션은 남는 폭을 바깥쪽으로 보내 글과 96px 간격을 지킨다 (Figma 01 랜딩)
    <section
      id={id}
      aria-labelledby={titleId}
      className={cn(
        'flex scroll-mt-4 flex-col gap-12 px-5 py-20 lg:flex-row lg:items-center lg:gap-24 lg:px-[max(56px,calc((100%-1576px)/2))] lg:py-35',
        tone === 'sunken' && 'bg-sunken',
        inverse && 'bg-inverse text-fg-inverse',
      )}
    >
      <div className="flex w-full flex-col lg:w-130 lg:shrink-0">
        <span
          aria-hidden
          className={cn(
            'font-display text-display-card italic lg:text-display-statement',
            inverse ? 'text-fg-inverse' : 'text-fg',
          )}
        >
          {no}
        </span>
        <span
          className={cn(
            'mt-4 font-mono text-label-mono uppercase',
            inverse ? 'text-fg-accent-on-dark' : 'text-fg-accent',
          )}
        >
          {label}
        </span>
        <h2
          id={titleId}
          className={cn(
            'mt-6 mb-0 text-heading-panel lg:text-heading-section',
            inverse ? 'text-fg-inverse' : 'text-fg',
          )}
        >
          {title[0]}
          <br />
          {title[1]}
        </h2>
        <p
          className={cn(
            'mt-6 mb-0 text-body-large',
            inverse ? 'text-fg-inverse-muted' : 'text-fg-secondary',
          )}
        >
          {body}
        </p>
        {children && <div className="mt-7">{children}</div>}
      </div>
      <div className={cn('flex min-w-0 flex-1', previewFirst && 'lg:order-first lg:justify-end')}>
        {preview}
      </div>
    </section>
  )
}

function ClosingCta() {
  return (
    <section
      aria-labelledby="landing-cta-title"
      className="flex flex-col items-center gap-6 px-5 py-24 text-center lg:px-14 lg:py-40"
    >
      <span className="font-mono text-label-mono text-fg-accent uppercase">
        3 minutes to your stylist
      </span>
      <h2
        id="landing-cta-title"
        className="m-0 font-display text-display-card text-fg sm:text-display-hero lg:text-display-statement"
      >
        Start <em className="italic">weaving</em>.
      </h2>
      <p className="m-0 text-body-lead text-fg-secondary">
        3분이면 나만의 스타일리스트가 준비돼요.
      </p>
      <Link to="/signup" className={cn(startLink, 'mt-2')}>
        내 취향 엮기 시작
      </Link>
    </section>
  )
}

function LandingFooter() {
  return (
    <footer className="flex items-center justify-between gap-4 border-t border-line-strong px-5 py-7 max-sm:flex-col lg:px-14">
      <span className="font-display text-display-kicker text-fg">LooM</span>
      <span className="text-body-caption text-fg-muted">Your taste, woven together.</span>
      <nav className="flex gap-4 text-body-caption text-fg-muted">
        <Link to="/terms">이용약관</Link>
        <Link to="/privacy">개인정보처리방침</Link>
      </nav>
      <span className="font-mono text-label-mono-small text-fg-muted uppercase">© 2026 LooM</span>
    </footer>
  )
}
