import { Link } from 'react-router'
import { Button } from '../../../shared/ui/Button'
import { InputField } from '../../../shared/ui/InputField'
import { AuthTabs } from './AuthTabs'
export function SignupEntry() {
  return (
    <form className="auth-form auth-form--signup" onSubmit={(event) => event.preventDefault()}>
      <AuthTabs active="signup" />
      <div className="auth-email-row">
        <InputField
          label="아이디 (이메일)"
          name="email"
          type="email"
          autoComplete="username"
          required
        />
        <Button variant="secondary" size="medium" disabled>
          인증번호 받기
        </Button>
      </div>
      <InputField
        label="비밀번호"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        maxLength={64}
        required
      />
      <InputField
        label="비밀번호 확인"
        name="passwordConfirmation"
        type="password"
        autoComplete="new-password"
        required
      />
      <InputField label="닉네임" name="username" autoComplete="nickname" required />
      <p className="auth-caption">성별과 연령대는 가입 후 취향을 설정할 때 알려주세요.</p>
      <Button type="submit" disabled>
        가입하고 취향 엮기 시작
      </Button>
      <p className="auth-prompt">
        이미 계정이 있나요? <Link to="/login">로그인</Link>
      </p>
    </form>
  )
}
