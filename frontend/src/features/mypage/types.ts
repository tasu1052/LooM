import type { AgeGroup, Gender } from '../../shared/types/userProfile'
import type { Situation, Style } from '../../shared/types/preferences'

export type PersonalColor =
  | 'SPRING_LIGHT'
  | 'SPRING_WARM'
  | 'SPRING_BRIGHT'
  | 'SUMMER_LIGHT'
  | 'SUMMER_COOL'
  | 'SUMMER_SOFT'
  | 'AUTUMN_SOFT'
  | 'AUTUMN_WARM'
  | 'AUTUMN_DEEP'
  | 'WINTER_DEEP'
  | 'WINTER_COOL'
  | 'WINTER_BRIGHT'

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
  styles: Style[]
  situations: Situation[]
  onboardingCompleted: boolean
  createdAt?: string
}

export type ProfileUpdate = Partial<Pick<UserProfile, 'username' | 'styles' | 'situations'>> & {
  ageGroup?: AgeGroup
  personalColor?: PersonalColor
}
