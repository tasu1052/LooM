import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { Progress } from './Progress'
import { Stepper } from './Stepper'
import { Tab, TabList } from './Tab'
import { TopNav } from './TopNav'

afterEach(cleanup)

function ClosetTabs() {
  const [active, setActive] = useState('items')
  return (
    <TabList aria-label="옷장 보기">
      <Tab size="sm" active={active === 'items'} onClick={() => setActive('items')} count={4}>
        단품
      </Tab>
      <Tab size="sm" active={active === 'sets'} onClick={() => setActive('sets')} count={2}>
        세트
      </Tab>
    </TabList>
  )
}

describe('Tab · TabList', () => {
  it('선택된 탭만 aria-selected 이고 Tab 순서에 들어간다', () => {
    render(<ClosetTabs />)
    const [items, sets] = screen.getAllByRole('tab')
    expect(screen.getByRole('tablist', { name: '옷장 보기' })).toBeTruthy()
    expect(items.getAttribute('aria-selected')).toBe('true')
    expect(items.tabIndex).toBe(0)
    expect(sets.getAttribute('aria-selected')).toBe('false')
    expect(sets.tabIndex).toBe(-1)
  })

  it('→ 키로 다음 탭으로 옮기고 선택한다', () => {
    render(<ClosetTabs />)
    const [items, sets] = screen.getAllByRole('tab')
    items.focus()
    fireEvent.keyDown(items, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(sets)
    expect(sets.getAttribute('aria-selected')).toBe('true')
  })
})

describe('TopNav', () => {
  it('현재 경로의 메뉴를 활성으로 표시한다', () => {
    render(
      <MemoryRouter initialEntries={['/closet']}>
        <TopNav
          items={[
            { label: '홈', to: '/', end: true },
            { label: '추천', to: '/recommend' },
            { label: '옷장', to: '/closet' },
          ]}
          right={<span>지</span>}
        />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: '옷장' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: '홈' }).getAttribute('aria-current')).toBeNull()
    expect(screen.getByRole('link', { name: 'Loom 홈' })).toBeTruthy()
    expect(screen.getByText('지')).toBeTruthy()
  })
})

describe('Stepper · Progress', () => {
  it('Stepper 는 지금 단계를 aria-current 로, 지난 단계를 완료로 알린다', () => {
    render(<Stepper steps={['상의', '하의', '아우터']} current={2} />)
    const current = screen.getByText('하의')
    expect(current.getAttribute('aria-current')).toBe('step')
    expect(screen.getByText('완료')).toBeTruthy()
    expect(screen.getByText('Step 02 / 03')).toBeTruthy()
  })

  it('Progress 는 진행 값을 progressbar 로 알린다', () => {
    render(<Progress step={1} total={3} aria-label="온보딩 진행" />)
    const bar = screen.getByRole('progressbar', { name: '온보딩 진행' })
    expect(bar.getAttribute('aria-valuenow')).toBe('1')
    expect(bar.getAttribute('aria-valuetext')).toBe('3단계 중 1단계')
    expect(bar.children).toHaveLength(3)
  })
})
