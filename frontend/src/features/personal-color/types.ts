import type { PersonalColor } from '../../shared/types/personalColor'

export type DiagnosisStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'

export type DiagnosisResult = {
  diagnosisId: number
  status: DiagnosisStatus
  personalColor: PersonalColor | null
  confidence: number | null
  failureReason: string | null
}
