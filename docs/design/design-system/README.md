# LooM 디자인 시스템

FE 공통 컴포넌트와 화면이 같이 쓰는 디자인 규칙의 입구. **값과 사용법은 코드에 있고, 이 문서는 어디를 보면 되는지와 규칙만 적는다.**

| 무엇 | 어디 |
|---|---|
| 색 · 간격 · 움직임 시간 · 레이아웃 값 | [`frontend/src/styles/tokens.css`](../../../frontend/src/styles/tokens.css) — 주석에 Figma 변수 이름 |
| Tailwind 이름 · 글꼴 · 모서리 · 그림자 · easing · 애니메이션 · 텍스트 스타일 | [`frontend/src/styles/theme.css`](../../../frontend/src/styles/theme.css) |
| 클래스 합치기 | [`frontend/src/shared/utils/cn.ts`](../../../frontend/src/shared/utils/cn.ts) |
| 공통 컴포넌트 · **언제 쓰나** | [`frontend/src/shared/ui/`](../../../frontend/src/shared/ui) — 각 파일 맨 위 JSDoc. 에디터에서 컴포넌트에 마우스를 올리면 보인다 |
| 모든 variant 모양 | 개발 서버 `/dev/ui` (운영 빌드에는 없음) |

## 공통 컴포넌트 (S15P31A104-37)

| 묶음 | 컴포넌트 | Figma node |
|---|---|---|
| 기본 | Button · Chip · Badge · Logo · Avatar | `42:48` · `42:54` · `42:68` · `42:7` · `42:9` |
| 폼 | Input · Checkbox · Radio · Switch · Select · MeasureInput | `43:18` · `43:28` · `43:37` · `43:47` · `43:49` · `68:232` |
| 내비 · 진행 | Tab(+TabList, `tabClassName`) · TopNav · Stepper · Progress | `43:74` · `43:158` · `43:97` · `43:111` |
| 피드백 | Toast(+`ToastProvider` · `useToast`) · Dialog · Tooltip | `46:117` · `46:126` · `46:123` |
| 상품 (S15P31A104-80) | ProductCard · LikeMark · FeedbackButton | A104 `338:2446` · `338:2584` · `338:2588` |
| 선택 카드 (S15P31A104-81) | LookCard · FitCard · StyleCard | A104 `338:2598` · `338:2609` · `338:2502` |
| 코디 (S15P31A104-82) | OutfitSlot · OrderSlot · OutfitCard | A104 `338:2513` · `338:2679` · `338:2536` |

- props 이름 · 값은 Figma 속성을 따른다 (`Variant=Primary` → `variant="primary"`, `Size=Large` → `size="lg"`). Hover · Focus · Disabled 는 prop 이 아니라 실제 상태
- 상태(선택 · 켜짐 · 열림)는 부모가 가진다: Chip `selected`, Switch `checked` + `onCheckedChange`, Tab `active`, Dialog `open` + `onClose`
- 토스트는 `ToastProvider` 가 `App.tsx` 에 있어서 어디서든 `useToast()` 로 띄운다
- 화면 적용: `AppLayout` 헤더 = TopNav + Avatar, `AuthTabs` = `tabClassName`(Medium), 홈 로고 링크 `Brand` = Logo 를 감싼 링크

### Figma 와 다르게 구현한 것 (Figma 확인 필요)

| 컴포넌트 | Figma | 구현 |
|---|---|---|
| Button Ghost | 설명은 "밑줄 텍스트", 컴포넌트는 밑줄 없음 | 밑줄 없음 (컴포넌트 기준) |
| Input 오류 문구 | 설명 12px, 컴포넌트 13px | 13px `Body/Caption` |
| Radio 선택됨 | 10×18 로 찌그러짐 | 18px 원 + 8px 점 |
| Switch | SVG 이미지 | 같은 크기(36×20, 손잡이 16) CSS. 켜고 끌 때 움직임 |
| Measure Input · Select | Focus 상태 없음 | Measure Input 인디고 밑줄, Select 전역 포커스 링 |
| Tab | 비활성 탭이 2px 낮음 | 투명 2px 밑줄로 높이 고정 |
| Stepper · Progress 점선 | 4px 선 · 3px 간격 | 브라우저 `dashed` |
| Toast · Dialog | 등장 · 퇴장 | 등장만 220ms fade-up (CSS). 퇴장은 즉시 |
| Toast 점 | SVG | 같은 6px 원 CSS |

### 범위 밖 (Figma 에는 있음)

화면 담당 일감에서 만들거나 나중에 정한다.

| 컴포넌트 | Node | 쓰는 화면 |
|---|---|---|
| ThreadLine | `46:143` | 서비스 소개 화면 |

## Tailwind 이름 규칙

| 종류 | 규칙 | 예 |
|---|---|---|
| 면 색 | `bg-` + 용도 | `bg-page` · `bg-sunken` · `bg-inverse` · `bg-placeholder` |
| 글자 색 | `text-fg` · `text-fg-*` | `text-fg` · `text-fg-muted` · `text-fg-inverse` · `text-fg-accent` |
| 선 색 | `border-line` · `border-line-*` | `border-line`(빈 입력) · `border-line-strong`(입력됨 · 잉크 보더) |
| 포인트 · 피드백 | 이름 그대로 | `outline-accent` · `border-accent` · `text-danger` · `bg-success-soft` |
| 텍스트 스타일 | `text-` + Figma 이름 kebab-case | `Heading/Page` → `text-heading-page`, `Label/Mono` → `text-label-mono` |
| 간격 | Tailwind 기본 4px 배수 | `p-4` = 16 · `gap-14` = 56 |
| 그림자 · easing · 시간 · 애니메이션 | 이름 그대로 · 변수 | `shadow-pop` · `ease-weave` · `duration-(--dur-fast)` · `animate-fade-up` |

- 텍스트 스타일 하나가 크기 · 행간 · 자간 · 굵기를 함께 준다. Display · Brand 는 `font-display`, Label 은 `font-mono uppercase` 를 같이 쓰고, 이탤릭 변형은 `italic` 을 붙인다
- Tailwind 기본 색 · 크기(`text-sm`, `bg-gray-100` 등)는 지워져 있어서 쓸 수 없다

## 기준 자료

- **기준 파일은 Figma `LooM`** — https://www.figma.com/design/gbzdZ3iCdJkdDNMLhHVxtA/LooM
  - 기존 목업 파일 `A104`(`YHKXDYQoFzzYDFhWynWgLi`, [frontend-foundation.md](../frontend-foundation.md))와 **다른 파일**이다
  - `A104` 목업을 디자인 시스템(변수 · 텍스트 스타일 · 컴포넌트)으로 다시 정리한 파일이 `LooM` 이다. 공통 컴포넌트 · 토큰은 `LooM` 을 따른다
  - 페이지: Foundations `0:1` · Components `41:2` · Mockups `41:3` · Wireframes `41:4`
  - 변수에 CSS 이름(`var(--text-primary)` 등)이 붙어 있다 → 코드 토큰 이름과 1:1
- 값이 서로 다를 때: **Figma 변수 · 텍스트 스타일 > Figma 컴포넌트 > 핸드오프 자료**
- 코드와 Figma 가 다르면 둘 중 하나를 고치는 MR 을 낸다. 화면 코드에서 임의로 맞추지 않는다
- 모서리 · 그림자 · easing · 시간은 Figma 변수에 없어서 디자인 핸드오프 `tokens/*.css` 값을 옮겼다
- Figma Foundations 설명 글에는 국문 글꼴이 Noto Sans KR 로 적혀 있지만 변수 `--font-sans` 값은 Pretendard 다. **코드는 Pretendard.** MCP 스크린샷은 Pretendard 가 없어 다른 글꼴로 보일 수 있다

## 화면을 만들 때 순서

1. 필요한 UI 가 `shared/ui` 에 있으면 **그 컴포넌트를 쓴다.** 같은 모양을 화면에서 새로 만들지 않는다
2. 색 · 간격 · 글자는 위 이름 규칙의 Tailwind 클래스로만 쓴다 (`text-fg-muted`, `p-4`, `text-body-default`)
3. 없는 컴포넌트 · 값이 필요하면 코드에서 만들지 말고 FE 채널에 공유 → Figma `LooM` → `tokens.css` · `theme.css` 순서로 추가
4. 컴포넌트 모양은 `/dev/ui` 에서 확인한다

## 원칙

- **모서리 0** 이 기본. 원형(`999px`)은 아바타 · 점 · 스위치 트랙 · 촬영 버튼만
- **그림자 없음** 이 기본. 떠 있는 레이어만: 툴팁 · 드롭다운 `shadow-pop`, 다이얼로그 · 토스트 `shadow-overlay`
- **인디고(accent)는 선으로만** — 선택 아웃라인, 활성 내비 밑줄, 진행선, 작은 점 · 라벨. 면 채움 금지
  - 예외: Feedback Button 좋아요 선택 상태만 인디고 채움
- 선택 표현: 카드 `outline 2px accent, offset 5px` / 슬롯은 보더
- 비활성: `opacity .3`
- 포커스: `:focus-visible` 에 `outline 2px accent, offset 2px`
- 국문은 `word-break: keep-all`
- 움직임에 바운스 없음. `prefers-reduced-motion: reduce` 에서는 끄거나 즉시 전환

## 코드 규칙 (DECISIONS #67)

- 스타일은 **Tailwind CSS v4**. 색은 `tokens.css` 변수가 원본이고 `theme.css` 의 `@theme inline` 으로 연결한다
- Tailwind 기본 색 · 모서리 · 그림자 · 글자 크기 · 애니메이션은 지운다 (`initial`). **토큰 밖 값 사용 금지**
- 컴포넌트에 hex · px 를 직접 쓰지 않는다. 필요한 값이 없으면 토큰을 추가하는 것부터
- Preflight(Tailwind 기본 리셋)는 아직 끈 상태다. `<button>` 을 직접 쓸 때 `border-0 bg-transparent p-0` 으로 브라우저 기본 모양을 지운다
- 전역 리셋 `index.css` 는 `@layer base` 안에 있다. 레이어 밖에 CSS 를 두면 Tailwind 클래스를 덮어쓴다
- 새 Tailwind 이름(텍스트 스타일 · 그림자 · 애니메이션 등)을 추가하면 `cn.ts` 의 목록에도 넣는다. 안 넣으면 클래스 병합에서 지워질 수 있다
- variant 는 `cva`, 클래스 병합은 `cn()` (clsx + tailwind-merge). 컴포넌트 파일에서는 컴포넌트만 export (variant 함수는 별도 파일, 예: `tabVariants.ts`)
- 애니메이션: 가벼운 전환은 CSS transition, 레이아웃 이동 · 드래그는 Motion (`motion/react`)
- 컴포넌트 위치는 `src/shared/ui`. API 호출 · 도메인 상태 없이 props 만 받는다
- 새 컴포넌트는 맨 위 JSDoc 에 "언제 쓰나"를 적고 `/dev/ui` 에 variant 전체를 추가한다

## 미정 (TBD)

- 로고 파일 — 지금은 Bodoni Moda 텍스트 워드마크
- Spinner — Figma 컴포넌트 없음. 필요해지면 Figma 에 먼저 추가
- Heading/Section — Figma 화면에는 있지만 값이 변수에 연결되지 않음. `theme.css` 값은 핸드오프 가이드 기준
- Heading/Hero(54) · Display/Result Large(72) · Display/Result(56) — 핸드오프 가이드에만 있고 Figma 에 없음. 필요해지면 Figma 에 먼저 추가
- FitCard — 핏은 3개 `SLIM 슬림핏 · STANDARD 정핏 · OVER 오버핏` 으로 확정(#51). Figma 의 4단계(Semi Over 포함)는 3단계로 고쳐야 함 (S15P31A104-81)
