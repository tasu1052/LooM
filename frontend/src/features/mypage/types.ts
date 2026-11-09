import type { AgeGroup, Gender } from '../../shared/types/userProfile'
import type { Situation, StyleVector } from '../../shared/types/preferences'
import type { PersonalColor } from '../../shared/types/personalColor'

export type { PersonalColor } from '../../shared/types/personalColor'

export type UserProfile = {
  email: string
  username: string
  information: {
    gender: Gender | null
    ageGroup: AgeGroup | null
    heightCm: number | null
    weightKg: number | null
    personalFit: 'SLIM' | 'STANDARD' | 'OVER' | null
    personalColor: PersonalColor | null
  }
  styles: StyleVector | null
  situations: Situation[]
  onboardingCompleted: boolean
  provider: 'EMAIL' | 'KAKAO' | 'GOOGLE' | 'NAVER'
  createdAt?: string
}

export type ProfileUpdate = Partial<Pick<UserProfile, 'username' | 'situations'>> & {
  ageGroup?: AgeGroup
  lookIds?: number[]
  personalColor?: PersonalColor
}
