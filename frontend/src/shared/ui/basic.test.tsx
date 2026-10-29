import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Avatar } from './Avatar'
import { Badge } from './Badge'
import { Button } from './Button'
import { Chip } from './Chip'
import { Logo } from './Logo'

afterEach(cleanup)

describe('Button', () => {
  it('기본은 type=button · primary · lg 이다', () => {
    render(<Button>저장</Button>)
    const button = screen.getByRole('button', { name: '저장' })
    expect(button.getAttribute('type')).toBe('button')
    expect(button.className).toContain('bg-inverse')
    expect(button.className).toContain('h-13')
  })

  it('variant · size · fullWidth 를 클래스로 반영하고 className 으로 덮어쓸 수 있다', () => {
    render(
      <Button variant="secondary" size="md" fullWidth className="h-14">
        취소
      </Button>,
    )
    const button = screen.getByRole('button', { name: '취소' })
    expect(button.className).toContain('border-line-strong')
    expect(button.className).toContain('w-full')
    expect(button.className).toContain('h-14')
    expect(button.className).not.toContain('h-11')
  })

  it('disabled 이면 클릭을 받지 않는다', () => {
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        로그인
      </Button>,
    )
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))
    expect(onClick).not.toHaveBeenCalled()
  })
})

describe('Chip', () => {
  it('selected 를 aria-pressed 로 알리고 클릭을 전달한다', () => {
    const onClick = vi.fn()
    const { rerender } = render(<Chip onClick={onClick}>상의</Chip>)
    const chip = screen.getByRole('button', { name: '상의' })
    expect(chip.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(chip)
    expect(onClick).toHaveBeenCalledTimes(1)

    rerender(
      <Chip selected onClick={onClick}>
        상의
      </Chip>,
    )
    expect(chip.getAttribute('aria-pressed')).toBe('true')
    expect(chip.className).toContain('bg-inverse')
  })
})

describe('Badge · Logo · Avatar', () => {
  it('Badge 는 tone 별 색을 쓰고 버튼이 아니다', () => {
    render(<Badge tone="danger">Live</Badge>)
    const badge = screen.getByText('Live')
    expect(badge.tagName).toBe('SPAN')
    expect(badge.className).toContain('bg-danger-soft')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('Logo 는 워드마크를 보여 주고 tone 을 바꾼다', () => {
    render(<Logo tone="inverse" />)
    expect(screen.getByText('LooM').className).toContain('bg-inverse')
  })

  it('Avatar 는 이니셜을 보여 준다', () => {
    render(<Avatar initial="지" aria-label="내 계정" />)
    expect(screen.getByLabelText('내 계정').textContent).toBe('지')
  })
})
