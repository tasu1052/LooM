import { describe, expect, it } from 'vitest'
import { isValidPassword } from '../../shared/utils/password'

describe('비밀번호 규칙', () => {
  it('영문과 숫자를 포함한 ASCII 출력 문자만 8~64자 허용한다', () => {
    for (const value of ['loom1234', 'loom1234!', 'a1' + 'x'.repeat(62)]) {
      expect(isValidPassword(value)).toBe(true)
    }
    for (const value of [
      'abc1234',
      'a1' + 'x'.repeat(63),
      'abcdefgh',
      '12345678',
      'abc12345 한',
      'abc12345한',
      'abc12345\t',
    ]) {
      expect(isValidPassword(value)).toBe(false)
    }
  })
})
