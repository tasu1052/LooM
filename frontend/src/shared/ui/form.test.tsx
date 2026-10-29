import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Checkbox } from './Checkbox'
import { Input } from './Input'
import { MeasureInput } from './MeasureInput'
import { Radio } from './Radio'
import { Select } from './Select'
import { Switch } from './Switch'

afterEach(cleanup)

describe('Input', () => {
  it('라벨과 입력이 연결되고 오류가 없으면 문구를 보이지 않는다', () => {
    render(<Input label="이메일" name="email" />)
    const input = screen.getByLabelText('이메일')
    expect(input.getAttribute('aria-invalid')).toBeNull()
    expect(input.className).toContain('border-line')
    expect(screen.queryByText(/확인해/)).toBeNull()
  })

  it('error 가 있으면 aria-invalid 와 문구를 연결한다', () => {
    render(<Input label="이메일" error="이메일 형식을 확인해 주세요" />)
    const input = screen.getByLabelText('이메일')
    const message = screen.getByText('이메일 형식을 확인해 주세요')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBe(message.id)
    expect(input.className).toContain('border-danger')
  })

  it('className 은 바깥 묶음에, 나머지 속성은 input 에 붙는다', () => {
    const { container } = render(<Input label="닉네임" className="flex-1" maxLength={10} />)
    expect((container.firstChild as HTMLElement).className).toContain('flex-1')
    expect(screen.getByLabelText('닉네임').getAttribute('maxlength')).toBe('10')
  })
})

describe('Checkbox · Radio', () => {
  it('Checkbox 는 라벨을 눌러도 체크된다', () => {
    render(<Checkbox label="로그인 유지" />)
    const box = screen.getByRole('checkbox', { name: '로그인 유지' }) as HTMLInputElement
    fireEvent.click(screen.getByText('로그인 유지'))
    expect(box.checked).toBe(true)
  })

  it('같은 name 의 Radio 는 하나만 선택된다', () => {
    render(
      <fieldset>
        <Radio name="fit" value="slim" label="슬림" />
        <Radio name="fit" value="regular" label="레귤러" defaultChecked />
      </fieldset>,
    )
    const slim = screen.getByRole('radio', { name: '슬림' }) as HTMLInputElement
    const regular = screen.getByRole('radio', { name: '레귤러' }) as HTMLInputElement
    fireEvent.click(slim)
    expect(slim.checked).toBe(true)
    expect(regular.checked).toBe(false)
  })
})

describe('Switch', () => {
  function Controlled({ onChange }: { onChange: (next: boolean) => void }) {
    const [on, setOn] = useState(false)
    return (
      <Switch
        label="착장 미리보기 저장"
        checked={on}
        onCheckedChange={(next) => {
          setOn(next)
          onChange(next)
        }}
      />
    )
  }

  it('role=switch 로 상태를 알리고 누르면 반대 값을 넘긴다', () => {
    const onChange = vi.fn()
    render(<Controlled onChange={onChange} />)
    const toggle = screen.getByRole('switch', { name: '착장 미리보기 저장' })
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(toggle)
    expect(onChange).toHaveBeenCalledWith(true)
    expect(toggle.getAttribute('aria-checked')).toBe('true')
  })

  it('disabled 이면 바뀌지 않는다', () => {
    const onCheckedChange = vi.fn()
    render(<Switch label="알림" checked={false} onCheckedChange={onCheckedChange} disabled />)
    fireEvent.click(screen.getByRole('switch', { name: '알림' }))
    expect(onCheckedChange).not.toHaveBeenCalled()
  })
})

describe('Select · MeasureInput', () => {
  it('Select 는 라벨로 찾을 수 있고 option 을 그대로 쓴다', () => {
    render(
      <Select label="평소 사이즈" defaultValue="M">
        <option value="S">S (90)</option>
        <option value="M">M (95)</option>
      </Select>,
    )
    const select = screen.getByLabelText('평소 사이즈') as HTMLSelectElement
    expect(select.value).toBe('M')
    fireEvent.change(select, { target: { value: 'S' } })
    expect(select.value).toBe('S')
  })

  it('MeasureInput 은 소수 입력 키패드와 단위를 보여 준다', () => {
    render(<MeasureInput label="키" unit="cm" placeholder="168" />)
    const input = screen.getByLabelText('키')
    expect(input.getAttribute('type')).toBe('number')
    expect(input.getAttribute('inputmode')).toBe('decimal')
    expect(input.getAttribute('step')).toBe('any')
    expect(input.getAttribute('placeholder')).toBe('168')
    expect(screen.getByText('cm')).toBeTruthy()
  })
})
