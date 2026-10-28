import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../shared/ui/Button'
import { InputField } from '../../../shared/ui/InputField'
import { Checkbox } from '../../../shared/ui/Checkbox'
import divider from '../../../assets/figma/divider.svg'
import { AuthTabs } from './AuthTabs'
export function LoginEntry() {
  const [notice, setNotice] = useState('')
  return (
    <form
      className="auth-form"
      onSubmit={(event) => {
        event.preventDefault()
        setNotice('로그인 서비스를 준비하고 있어요.')
      }}
    >
      <AuthTabs active="login" />
      <InputField label="이메일" name="email" type="email" autoComplete="username" required />
      <InputField
        label="비밀번호"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <div className="auth-options">
        <Checkbox
          label="로그인 유지"
          defaultChecked
          disabled
          title="로그인은 30분 동안 유지돼요."
        />
        <Link to="/password-reset">비밀번호 찾기</Link>
      </div>
      <Button type="submit">로그인</Button>
      <div className="auth-divider">
        <span className="auth-divider-line">
          <img src={divider} alt="" />
        </span>
        <span className="auth-divider-label">간편 로그인은 준비 중이에요</span>
        <span className="auth-divider-line">
          <img src={divider} alt="" />
        </span>
      </div>
      <div className="auth-providers" aria-label="간편 로그인 준비 중">
        {['Google', '카카오', '네이버'].map((provider) => (
          <Button key={provider} variant="secondary" disabled>
            {provider}로 계속하기
          </Button>
        ))}
      </div>
      <p className="auth-prompt">
        처음이신가요? <Link to="/signup">회원가입</Link>
      </p>
      {notice && (
        <p className="auth-notice" role="status">
          {notice}
        </p>
      )}
    </form>
  )
}
