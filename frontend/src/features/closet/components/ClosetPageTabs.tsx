import type { ReactNode } from 'react'
import { NavLink } from 'react-router'
import { tabClassName } from '../../../shared/ui/tabVariants'

/**
 * 옷장 | 내 코디 페이지 탭 (Figma 07 · 08 Page Tabs, Tab Large). 서로 다른 페이지라 링크로 옮긴다.
 * 화면 제목(h1)은 스크린리더용으로만 둔다 — 보이는 제목은 활성 탭이 대신한다.
 */
export function ClosetPageTabs({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="closet-page-tabs flex items-end justify-between gap-4 border-0 border-b border-solid border-line-subtle">
      <h1 className="sr-only">{title}</h1>
      {/* 768px 미만은 글자 · 간격을 줄인다 — App.css .closet-page-tabs (S15P31A104-179, CLO-TC-08) */}
      <nav aria-label="옷장 메뉴" className="flex items-end gap-10">
        <NavLink
          to="/closet"
          end
          className={({ isActive }) => `${tabClassName({ active: isActive })} no-underline`}
        >
          옷장
        </NavLink>
        <NavLink
          to="/outfits"
          className={({ isActive }) => `${tabClassName({ active: isActive })} no-underline`}
        >
          내 코디
        </NavLink>
      </nav>
      {/* 탭 줄 오른쪽 동작 (내 코디: 실시간 착장 시작, Figma 08).
          줄 높이를 늘리지 않게(옷장 ↔ 내 코디 오갈 때 탭이 위아래로 튀지 않게) 자리는 그대로 두고,
          아래 구분선에 닿지 않도록 그림만 12px 위로 올린다 */}
      {action && <div className="self-center -translate-y-3">{action}</div>}
    </div>
  )
}
