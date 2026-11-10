import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../../shared/ui/Button'
import { logout } from '../../auth/logout'
import { getErrorMessage } from '../../../shared/api/errorMessages'
import { GENDER_OPTIONS } from '../../../shared/types/userProfile'
import { topStyleLabels } from '../../../shared/types/preferences'
import { changePassword, getProfile, updateProfile, withdraw } from '../api'
import { PERSONAL_COLORS } from '../options'
import { ProfileEditor } from './ProfileEditor'
import { StyleEditor, type LookPickerRender } from './StyleEditor'
import { PasswordEditor } from './PasswordEditor'
import { WithdrawDialog } from './WithdrawDialog'
import type { ProfileUpdate, UserProfile } from '../types'

function label<T extends string>(value: T | null, options: { label: string; value: T }[]) {
  return value ? (options.find((option) => option.value === value)?.label ?? value) : '미설정'
}

export type MypageServices = {
  getProfile: (signal?: AbortSignal) => Promise<UserProfile>
  updateProfile: (changes: ProfileUpdate) => Promise<void>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  signOut: () => void
  withdraw: () => Promise<void>
}

const defaultServices: MypageServices = {
  getProfile,
  updateProfile,
  changePassword,
  signOut: () => void logout(),
  withdraw,
}

// 접힘 · 화살표 없이 계정부터 순서대로 전부 펼쳐 보여주고, 바꿀 수 있는 곳마다 저장 버튼을 둔다.
export function MypageEntry({
  services = defaultServices,
  renderLookPicker,
}: {
  services?: MypageServices
  renderLookPicker?: LookPickerRender
}) {
  const navigate = useNavigate()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [saved, setSaved] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    services
      .getProfile(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setProfile(result)
        setError('')
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted)
          setError(getErrorMessage(err, '내 정보를 불러오지 못했어요.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [attempt, services])

  if (loading)
    return (
      <p role="status" className="p-6 text-body-small text-fg-muted">
        내 정보를 불러오고 있어요.
      </p>
    )
  if (!profile)
    return (
      <section className="flex flex-col items-start gap-4 p-6">
        <p role="alert" className="text-body-small text-danger">
          {saved
            ? '저장은 완료됐지만 정보를 다시 불러오지 못했어요.'
            : error || '내 정보를 불러오지 못했어요.'}
        </p>
        <Button
          variant="secondary"
          onClick={() => {
            setLoading(true)
            setAttempt((value) => value + 1)
          }}
        >
          다시 시도
        </Button>
      </section>
    )
  const info = profile.information
  const styleNames = topStyleLabels(profile.styles)
  async function handleSave(changes: ProfileUpdate) {
    await services.updateProfile(changes)
    setSaved(true)
    setProfile(null)
    setLoading(true)
    setAttempt((value) => value + 1)
  }
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:gap-20">
      {/* 오른쪽 정보가 길어져도 패널은 화면 높이에 붙어 있고 본문만 스크롤된다 */}
      <aside className="flex min-h-[420px] flex-col gap-6 bg-inverse p-8 text-fg-inverse lg:sticky lg:top-6 lg:h-[calc(100svh-3rem)]">
        <p className="font-mono text-label-mono uppercase text-fg-inverse-muted">My taste thread</p>
        <div className="flex-1" aria-hidden="true" />
        <p className="font-display text-display-card">
          {profile.username}, <em>woven.</em>
        </p>
        <p className="text-body-small text-fg-inverse-muted">
          내가 선택한 취향을 바탕으로 옷을 추천해요.
        </p>
        <dl className="grid gap-4 text-body-small">
          <div>
            <dt className="text-fg-inverse-muted">스타일</dt>
            <dd className="m-0 mt-1">{styleNames.join(', ') || '미설정'}</dd>
          </div>
          <div>
            <dt className="text-fg-inverse-muted">퍼스널 컬러</dt>
            <dd className="m-0 mt-1">{label(info.personalColor, PERSONAL_COLORS)}</dd>
          </div>
        </dl>
      </aside>
      <section className="min-w-0 pt-2">
        <p className="font-mono text-label-mono uppercase text-fg-muted">My page</p>
        <h1 className="mt-3 text-heading-page text-fg">{profile.username}님</h1>
        {saved && (
          <p role="status" className="mt-4 text-body-small text-fg-secondary">
            프로필을 저장했어요.
          </p>
        )}
        <section className="mt-7 border-t border-line-strong py-6">
          <h2 className="text-title-large text-fg">계정</h2>
          <dl className="mt-4 grid gap-3 text-body-small text-fg-secondary">
            <div>
              <dt>이메일</dt>
              <dd className="m-0">{profile.email}</dd>
            </div>
            {profile.createdAt && !Number.isNaN(Date.parse(profile.createdAt)) && (
              <div>
                <dt>가입일</dt>
                <dd className="m-0">{new Date(profile.createdAt).toLocaleDateString('ko-KR')}</dd>
              </div>
            )}
            <div>
              <dt>성별</dt>
              <dd className="m-0">{label(info.gender, GENDER_OPTIONS)}</dd>
            </div>
            <div>
              <dt>키 / 몸무게</dt>
              <dd className="m-0">
                {info.heightCm == null ? '미입력' : info.heightCm + 'cm'} /{' '}
                {info.weightKg == null ? '미입력' : info.weightKg + 'kg'}
              </dd>
            </div>
            <div>
              <dt>선호 핏</dt>
              <dd className="m-0">
                {label(info.personalFit, [
                  { value: 'SLIM', label: '슬림핏' },
                  { value: 'STANDARD', label: '정핏' },
                  { value: 'OVER', label: '오버핏' },
                ])}
              </dd>
            </div>
          </dl>
          {/* 키 · 몸무게 · 선호 핏은 USER-03 허용 키 밖 (spec/07 TBD) — BE가 열어주면 프로필 폼으로 옮긴다 */}
          <p className="mt-3 text-body-caption text-fg-muted">
            키 · 몸무게 · 선호 핏은 아직 여기서 바꿀 수 없어요.
          </p>
          {profile.provider !== 'EMAIL' ? null : changingPassword ? (
            <PasswordEditor
              onCancel={() => setChangingPassword(false)}
              onChangePassword={services.changePassword}
            />
          ) : (
            <Button
              variant="secondary"
              size="md"
              className="mt-6"
              onClick={() => setChangingPassword(true)}
            >
              비밀번호 변경
            </Button>
          )}
        </section>
        <section className="border-t border-line-subtle py-6">
          <h2 className="text-title-large text-fg">프로필</h2>
          <p className="mt-1 text-body-small text-fg-muted">
            닉네임 · 연령대 · 퍼스널 컬러를 바꿀 수 있어요.
          </p>
          <div className="mt-5">
            <ProfileEditor
              profile={profile}
              onSave={(changes) => {
                setSaved(false)
                return handleSave(changes)
              }}
            />
          </div>
        </section>
        <section className="border-t border-line-subtle py-6">
          <h2 className="text-title-large text-fg">선호 스타일</h2>
          <p className="mt-1 text-body-small text-fg-muted">
            코디 사진을 다시 고르면 추천 스타일이 바뀌어요.
          </p>
          <div className="mt-5">
            <StyleEditor
              styles={profile.styles}
              onSave={(lookIds) => {
                setSaved(false)
                return handleSave({ lookIds })
              }}
              renderLookPicker={renderLookPicker}
            />
          </div>
        </section>
        <section className="border-t border-line-subtle py-6">
          <h2 className="text-title-large text-fg">퍼스널 컬러 재진단</h2>
          <p className="mt-2 text-body-small text-fg-muted">
            {label(info.personalColor, PERSONAL_COLORS)} · 사진으로 다시 진단할 수 있어요
          </p>
          <Button
            variant="secondary"
            size="md"
            className="mt-4"
            onClick={() => navigate('/mypage/personal-color')}
          >
            퍼스널 컬러 재진단
          </Button>
        </section>
        <div className="flex gap-2 border-t border-line-subtle pt-6">
          <Button variant="ghost" size="md" onClick={services.signOut}>
            로그아웃
          </Button>
          <Button variant="ghost" size="md" onClick={() => setWithdrawing(true)}>
            회원 탈퇴
          </Button>
        </div>
        <WithdrawDialog
          open={withdrawing}
          onClose={() => setWithdrawing(false)}
          onWithdraw={services.withdraw}
        />
      </section>
    </div>
  )
}
