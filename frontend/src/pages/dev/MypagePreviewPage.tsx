import { useState } from 'react'
import { MypageEntry } from '../../features/mypage/components/MypageEntry'
import type { MypageServices } from '../../features/mypage/components/MypageEntry'
import type { UserProfile } from '../../features/mypage/types'
import { Button } from '../../shared/ui/Button'

function createPreviewServices(onSignOut: () => void): MypageServices {
  let profile: UserProfile = {
    email: 'user@example.com',
    username: '민우',
    information: {
      gender: 'MALE',
      ageGroup: 'EARLY_TWENTIES',
      heightCm: 175,
      weightKg: 70,
      personalFit: 'STANDARD',
      personalColor: 'SPRING_LIGHT',
    },
    styles: ['CASUAL_DAILY'],
    situations: ['DAILY', 'WORK'],
    onboardingCompleted: true,
    provider: 'EMAIL',
    createdAt: '2026-10-29T00:00:00Z',
  }
  return {
    getProfile: async () => profile,
    updateProfile: async (changes) => {
      profile = {
        ...profile,
        ...('username' in changes ? { username: changes.username! } : {}),
        ...('styles' in changes ? { styles: changes.styles! } : {}),
        ...('situations' in changes ? { situations: changes.situations! } : {}),
        information: {
          ...profile.information,
          ...('ageGroup' in changes ? { ageGroup: changes.ageGroup! } : {}),
          ...('personalColor' in changes ? { personalColor: changes.personalColor! } : {}),
        },
      }
    },
    changePassword: async () => {},
    signOut: onSignOut,
    withdraw: async () => onSignOut(),
  }
}

export default function MypagePreviewPage() {
  const [ended, setEnded] = useState(false)
  const [services] = useState(() => createPreviewServices(() => setEnded(true)))
  if (ended)
    return (
      <section className="grid gap-4 p-6">
        <p>미리보기를 종료했어요.</p>
        <Button onClick={() => setEnded(false)}>다시 보기</Button>
      </section>
    )
  return (
    <>
      <p className="mb-6 text-body-small text-fg-muted">개발 미리보기 · 예시 데이터</p>
      <MypageEntry services={services} />
    </>
  )
}
