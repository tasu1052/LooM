import { Link } from 'react-router'
import { Button } from '../../../shared/ui/Button'
import { InputField } from '../../../shared/ui/InputField'
export function PasswordResetEntry() {
  return (
    <section className="auth-form">
      <div className="auth-form-heading">
        <p className="label-mono">RESET PASSWORD</p>
        <h1>비밀번호 찾기</h1>
        <p>가입한 이메일로 비밀번호를 다시 설정해요.</p>
      </div>
      <InputField label="이메일" name="email" type="email" autoComplete="email" />
      <Button disabled>인증번호 받기</Button>
      <Link className="auth-prompt" to="/login">
        로그인으로 돌아가기
      </Link>
    </section>
  )
}
