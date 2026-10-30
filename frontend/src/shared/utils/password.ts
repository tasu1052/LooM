const passwordPattern = /^(?=.*[A-Za-z])(?=.*\d)[\x21-\x7E]{8,64}$/

export function isValidPassword(password: string) {
  return passwordPattern.test(password)
}

export const PASSWORD_REQUIREMENTS =
  '비밀번호는 공백 없이 영문과 숫자를 포함해 8~64자로 입력해주세요. 특수문자도 사용할 수 있어요.'
