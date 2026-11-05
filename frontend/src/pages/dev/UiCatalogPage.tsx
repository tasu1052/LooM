import { useState, type ReactNode } from 'react'
import { Avatar } from '../../shared/ui/Avatar'
import { Badge, type BadgeProps } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { FeedbackButton } from '../../shared/ui/FeedbackButton'
import { FitCard } from '../../shared/ui/FitCard'
import { LikeMark } from '../../shared/ui/LikeMark'
import { LookCard } from '../../shared/ui/LookCard'
import { OrderSlot, type OrderSlotItem } from '../../shared/ui/OrderSlot'
import { OutfitCard } from '../../shared/ui/OutfitCard'
import { OutfitSlot } from '../../shared/ui/OutfitSlot'
import { ProductCard } from '../../shared/ui/ProductCard'
import { StyleCard } from '../../shared/ui/StyleCard'
import { Checkbox } from '../../shared/ui/Checkbox'
import { Dialog } from '../../shared/ui/Dialog'
import { Chip } from '../../shared/ui/Chip'
import { Input } from '../../shared/ui/Input'
import { Logo } from '../../shared/ui/Logo'
import { MeasureInput } from '../../shared/ui/MeasureInput'
import { Progress } from '../../shared/ui/Progress'
import { Radio } from '../../shared/ui/Radio'
import { Select } from '../../shared/ui/Select'
import { Stepper } from '../../shared/ui/Stepper'
import { Switch } from '../../shared/ui/Switch'
import { Tab, TabList } from '../../shared/ui/Tab'
import { Toast } from '../../shared/ui/Toast'
import { useToast } from '../../shared/ui/toastContext'
import { Tooltip } from '../../shared/ui/Tooltip'
import { TopNav } from '../../shared/ui/TopNav'

// 개발 모드 전용 (router 에서 import.meta.env.DEV 일 때만 등록). 컴포넌트마다 Figma variant 전체 조합을 띄운다.

const BUTTON_VARIANTS = ['primary', 'secondary', 'ghost'] as const
const BUTTON_SIZES = ['lg', 'md'] as const
const BADGE_TONES: NonNullable<BadgeProps['tone']>[] = [
  'neutral',
  'ink',
  'thread',
  'success',
  'warning',
  'danger',
]

function Section({ title, node, children }: { title: string; node: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-6 border-t border-line-strong pt-6">
      <header className="flex flex-wrap items-baseline gap-3">
        <h2 className="text-heading-panel">{title}</h2>
        <span className="font-mono text-label-mono uppercase text-fg-muted">Figma {node}</span>
      </header>
      {children}
    </section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-6">
      <span className="w-40 font-mono text-label-mono-small uppercase text-fg-muted">{label}</span>
      {children}
    </div>
  )
}

export default function UiCatalogPage() {
  const [selectedChips, setSelectedChips] = useState<string[]>(['상의'])
  const [switchOn, setSwitchOn] = useState(true)
  const [switchOff, setSwitchOff] = useState(false)
  const [activeTabs, setActiveTabs] = useState({ lg: 0, md: 0, sm: 0 })
  const [dialogOpen, setDialogOpen] = useState(false)
  const [fit, setFit] = useState<'SLIM' | 'STANDARD' | 'OVER'>('STANDARD')
  const [lookSelected, setLookSelected] = useState(false)
  const [orderItems, setOrderItems] = useState<OrderSlotItem[]>([
    { id: 'top', category: 'TOP', label: '상의', required: true },
    { id: 'outer', category: 'OUTER', label: '아우터', required: false },
  ])
  const showToast = useToast()
  const toggleChip = (label: string) =>
    setSelectedChips((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    )

  return (
    <main className="mx-auto flex max-w-300 flex-col gap-14 px-14 py-14 max-sm:px-4">
      <header className="flex flex-col gap-2">
        <span className="font-mono text-label-mono uppercase text-fg-muted">
          Dev only · /dev/ui
        </span>
        <h1 className="text-heading-page">공통 컴포넌트</h1>
        <p className="text-body-default text-fg-secondary">
          Figma LooM Components(41:2) 기준. hover · focus 는 직접 마우스와 Tab 키로 확인한다.
        </p>
      </header>

      <Section title="ProductCard" node="338:2446">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          {([false, true] as const).flatMap((selected) =>
            (['none', 'like', 'dislike'] as const).map((feedback) => (
              <ProductCard
                key={String(selected) + feedback}
                alt="상품 이미지"
                name="울 블렌드 오버셔츠"
                brand="LOOM EDIT"
                meta="TOP / REGULAR"
                selected={selected}
                feedback={feedback}
              />
            )),
          )}
          <ProductCard alt="상품 이미지" name="옷장 상품" showBrand={false} showBadge />
        </div>
      </Section>
      <Section title="Like Mark" node="338:2584">
        <LikeMark />
      </Section>
      <Section title="Feedback Button" node="338:2588">
        {(['like', 'dislike'] as const).map((feedback) => (
          <Row key={feedback} label={feedback}>
            <FeedbackButton feedback={feedback} />
            <FeedbackButton feedback={feedback} selected />
            <FeedbackButton feedback={feedback} disabled />
          </Row>
        ))}
      </Section>
      <Section title="LookCard · FitCard · StyleCard" node="338:2598 · 338:2609 · 338:2502">
        <Row label="look">
          <div className="w-40">
            <LookCard
              alt="옷 선택"
              number="01"
              selected={lookSelected}
              onClick={() => setLookSelected(!lookSelected)}
            />
          </div>
          <div className="w-40">
            <LookCard alt="선택된 옷" number="02" selected />
          </div>
        </Row>
        <div
          role="radiogroup"
          aria-label="핏 예시"
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          {(['SLIM', 'STANDARD', 'OVER'] as const).map((value) => (
            <FitCard
              key={value}
              name="preview-fit"
              value={value}
              selected={fit === value}
              onChange={setFit}
            />
          ))}
        </div>
        <Row label="style">
          <div className="w-40">
            <StyleCard alt="미니멀 스타일" label="미니멀" />
          </div>
          <div className="w-40">
            <StyleCard alt="선택한 스타일" label="클래식" selected order="01" />
          </div>
        </Row>
      </Section>
      <Section title="OutfitSlot · OrderSlot · OutfitCard" node="338:2513 · 338:2679 · 338:2536">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(['filled', 'current', 'empty-current', 'next'] as const).map((state) => (
            <OutfitSlot
              key={state}
              state={state}
              category={state}
              alt="상품 이미지"
              item={state === 'filled' || state === 'current' ? '오버셔츠' : undefined}
            />
          ))}
        </div>
        <OrderSlot
          items={orderItems}
          onReorder={setOrderItems}
          onToggle={(id) =>
            setOrderItems((items) =>
              items.map((item) => (item.id === id ? { ...item, removed: !item.removed } : item)),
            )
          }
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <OutfitCard
            name="코디 01"
            outer={{ alt: '아우터' }}
            top={{ alt: '상의' }}
            bottom={{ alt: '하의' }}
          />
          <OutfitCard name="코디 02" outer={null} top={{ alt: '상의' }} bottom={{ alt: '하의' }} />
        </div>
      </Section>

      <Section title="Button" node="42:48">
        {BUTTON_VARIANTS.map((variant) =>
          BUTTON_SIZES.map((size) => (
            <Row key={variant + size} label={`${variant} · ${size}`}>
              <Button variant={variant} size={size}>
                옷장에 담기
              </Button>
              <Button variant={variant} size={size} disabled>
                옷장에 담기
              </Button>
            </Row>
          )),
        )}
        <Row label="fullWidth">
          <div className="w-80">
            <Button fullWidth>로그인</Button>
          </div>
        </Row>
      </Section>

      <Section title="Chip" node="42:54">
        {(['md', 'lg'] as const).map((size) => (
          <Row key={size} label={size}>
            {['상의', '하의', '아우터'].map((label) => (
              <Chip
                key={label}
                size={size}
                selected={selectedChips.includes(label)}
                onClick={() => toggleChip(label)}
              >
                {label}
              </Chip>
            ))}
            <Chip size={size} disabled>
              비활성
            </Chip>
          </Row>
        ))}
      </Section>

      <Section title="Badge" node="42:68">
        <Row label="tone">
          {BADGE_TONES.map((tone) => (
            <Badge key={tone} tone={tone}>
              {tone === 'neutral' ? 'Live' : tone}
            </Badge>
          ))}
        </Row>
      </Section>

      <Section title="Input" node="43:18">
        <Row label="empty · default · error">
          <Input className="w-80" label="이메일" />
          <Input className="w-80" label="이메일" defaultValue="jisu@loom.style" />
          <Input
            className="w-80"
            label="이메일"
            defaultValue="jisu@loom"
            error="이메일 형식을 확인해 주세요"
          />
        </Row>
        <Row label="disabled">
          <Input className="w-80" label="이메일" defaultValue="jisu@loom.style" disabled />
        </Row>
      </Section>

      <Section title="Checkbox · Radio · Switch" node="43:28 · 43:37 · 43:47">
        <Row label="checkbox">
          <Checkbox label="로그인 유지" />
          <Checkbox label="로그인 유지" defaultChecked />
          <Checkbox label="비활성" defaultChecked disabled />
        </Row>
        <Row label="radio">
          <fieldset className="flex gap-6 border-0 p-0">
            <legend className="sr-only">핏</legend>
            <Radio name="catalog-fit" value="slim" label="슬림" />
            <Radio name="catalog-fit" value="regular" label="레귤러" defaultChecked />
            <Radio name="catalog-fit" value="over" label="오버" disabled />
          </fieldset>
        </Row>
        <Row label="switch">
          <Switch label="착장 미리보기 저장" checked={switchOff} onCheckedChange={setSwitchOff} />
          <Switch label="착장 미리보기 저장" checked={switchOn} onCheckedChange={setSwitchOn} />
          <Switch label="비활성" checked={false} onCheckedChange={() => {}} disabled />
        </Row>
      </Section>

      <Section title="Select · Measure Input" node="43:49 · 68:232">
        <Row label="select">
          <Select className="w-80" label="평소 사이즈" defaultValue="M">
            <option value="S">S (90)</option>
            <option value="M">M (95)</option>
            <option value="L">L (100)</option>
          </Select>
        </Row>
        <Row label="measure · filled / empty">
          <MeasureInput className="w-50" label="키" unit="cm" defaultValue="168" />
          <MeasureInput className="w-50" label="키" unit="cm" placeholder="168" />
        </Row>
      </Section>

      <Section title="Tab" node="43:74">
        {(['lg', 'md', 'sm'] as const).map((size) => (
          <Row key={size} label={`${size} · ← → 키`}>
            <TabList aria-label={`${size} 탭 예시`}>
              {(size === 'md' ? ['로그인', '회원가입'] : ['옷장', '내 코디']).map((label, i) => (
                <Tab
                  key={label}
                  size={size}
                  active={activeTabs[size] === i}
                  onClick={() => setActiveTabs((current) => ({ ...current, [size]: i }))}
                  count={size === 'md' ? undefined : 4 - i}
                >
                  {label}
                </Tab>
              ))}
            </TabList>
          </Row>
        ))}
      </Section>

      <Section title="TopNav" node="43:158">
        <p className="text-body-small text-fg-muted">
          활성 메뉴는 현재 경로로 정해진다. 여기서는 홈 항목을 /dev/ui 로 연결해 활성 모양을 보여
          준다.
        </p>
        <TopNav
          className="-mx-14 max-sm:-mx-4"
          items={[
            { label: '홈', to: '/dev/ui', end: true },
            { label: '추천', to: '/recommend' },
            { label: '옷장', to: '/closet' },
          ]}
          right={<Avatar initial="지" />}
        />
      </Section>

      <Section title="Stepper · Progress" node="43:97 · 43:111">
        {[1, 2, 3].map((current) => (
          <Row key={current} label={`current ${current}`}>
            <Stepper
              className="min-w-0 max-w-full flex-wrap"
              steps={['상의', '하의', '아우터']}
              current={current}
            />
            <Progress className="w-67" step={current} total={3} aria-label="온보딩 진행" />
          </Row>
        ))}
        <Row label="2단계 흐름">
          <Stepper className="min-w-0 max-w-full flex-wrap" steps={['상의', '하의']} current={2} />
        </Row>
      </Section>

      <Section title="Toast · Dialog · Tooltip" node="46:117 · 46:126 · 46:123">
        <Row label="toast">
          <Toast message="옷장에 담았어요" action={{ label: '옷장 보기', onClick: () => {} }} />
          <Button
            variant="secondary"
            size="md"
            onClick={() =>
              showToast({
                message: '옷장에 담았어요',
                action: { label: '옷장 보기', onClick: () => {} },
              })
            }
          >
            토스트 띄우기
          </Button>
        </Row>
        <Row label="dialog">
          <Button variant="secondary" size="md" onClick={() => setDialogOpen(true)}>
            다이얼로그 열기
          </Button>
          <Dialog
            open={dialogOpen}
            onClose={() => setDialogOpen(false)}
            title="카메라 권한이 필요해요"
            actions={
              <>
                <Button variant="secondary" size="md" onClick={() => setDialogOpen(false)}>
                  나중에
                </Button>
                <Button size="md" onClick={() => setDialogOpen(false)}>
                  허용하기
                </Button>
              </>
            }
          >
            실시간 착장을 하려면 카메라 접근을 허용해 주세요. 영상은 저장되지 않아요.
          </Dialog>
        </Row>
        <Row label="tooltip · hover / focus">
          <Tooltip text="카메라 영역으로 끌어와 입어보세요">
            <Button variant="ghost" size="md">
              입어보기
            </Button>
          </Tooltip>
          <Tooltip text="아래에 뜨는 말풍선" placement="bottom">
            <Button variant="ghost" size="md">
              아래쪽
            </Button>
          </Tooltip>
        </Row>
      </Section>

      <Section title="Logo" node="42:7">
        <Row label="ink · inverse">
          <Logo />
          <Logo tone="inverse" />
        </Row>
      </Section>

      <Section title="Avatar" node="42:9">
        <Row label="initial">
          <Avatar initial="지" />
          <Avatar initial="M" />
        </Row>
      </Section>
    </main>
  )
}
