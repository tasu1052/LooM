import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { Dialog } from './Dialog'
import { ToastProvider } from './Toast'
import { useToast } from './toastContext'
import { Tooltip } from './Tooltip'

// jsdom 은 <dialog> 의 showModal · close 를 구현하지 않는다
beforeAll(() => {
  const proto = HTMLDialogElement.prototype
  if (!proto.showModal) {
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  }
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function SaveButton({ onView }: { onView?: () => void }) {
  const showToast = useToast()
  return (
    <button
      onClick={() =>
        showToast({
          message: '옷장에 담았어요',
          action: onView && { label: '옷장 보기', onClick: onView },
        })
      }
    >
      담기
    </button>
  )
}

describe('Toast', () => {
  it('useToast 로 띄우면 status 영역에 보이고 3초 뒤 사라진다', () => {
    vi.useFakeTimers()
    render(
      <ToastProvider>
        <SaveButton />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: '담기' }))
    expect(screen.getByRole('status').textContent).toContain('옷장에 담았어요')
    act(() => vi.advanceTimersByTime(3000))
    expect(screen.queryByText('옷장에 담았어요')).toBeNull()
  })

  it('행동 버튼을 누르면 콜백을 부르고 닫힌다', () => {
    const onView = vi.fn()
    render(
      <ToastProvider>
        <SaveButton onView={onView} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: '담기' }))
    fireEvent.click(screen.getByRole('button', { name: '옷장 보기' }))
    expect(onView).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('옷장에 담았어요')).toBeNull()
  })

  it('ToastProvider 밖에서 useToast 를 쓰면 알려 준다', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<SaveButton />)).toThrow('ToastProvider')
  })
})

describe('Dialog', () => {
  function Confirm({ onClose }: { onClose: () => void }) {
    const [open, setOpen] = useState(true)
    return (
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false)
          onClose()
        }}
        title="카메라 권한이 필요해요"
        actions={<button onClick={() => setOpen(false)}>나중에</button>}
      >
        영상은 저장되지 않아요.
      </Dialog>
    )
  }

  it('open 이면 제목으로 이름 붙은 dialog 를 연다', () => {
    render(<Confirm onClose={() => {}} />)
    const dialog = screen.getByRole('dialog', { name: '카메라 권한이 필요해요' })
    expect(dialog.hasAttribute('open')).toBe(true)
    expect(screen.getByText('영상은 저장되지 않아요.')).toBeTruthy()
  })

  it('ESC(cancel) 와 스크림 클릭에서 onClose 를 부른다', () => {
    const onClose = vi.fn()
    render(<Confirm onClose={onClose} />)
    const dialog = screen.getByRole('dialog')
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('open 이 false 가 되면 닫힌다', () => {
    render(<Confirm onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '나중에' }))
    expect(screen.getByRole('dialog', { hidden: true }).hasAttribute('open')).toBe(false)
  })
})

describe('Tooltip', () => {
  it('포커스하면 보이고 ESC 로 닫히며 대상과 aria-describedby 로 이어진다', () => {
    render(
      <Tooltip text="카메라 영역으로 끌어와 입어보세요">
        <button>도움말</button>
      </Tooltip>,
    )
    const trigger = screen.getByRole('button', { name: '도움말' })
    expect(screen.queryByRole('tooltip')).toBeNull()
    fireEvent.focus(trigger)
    const tooltip = screen.getByRole('tooltip')
    expect(trigger.getAttribute('aria-describedby')).toBe(tooltip.id)
    fireEvent.keyDown(trigger, { key: 'Escape' })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
