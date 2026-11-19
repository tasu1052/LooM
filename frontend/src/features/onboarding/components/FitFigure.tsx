import fitOver from '../../../assets/onboarding/fit-over.png'
import fitSlim from '../../../assets/onboarding/fit-slim.png'
import fitStandard from '../../../assets/onboarding/fit-standard.png'
import type { Fit } from '../model/onboardingDraft'

const IMAGES: Record<Fit, string> = { SLIM: fitSlim, STANDARD: fitStandard, OVER: fitOver }

/** 같은 상체에 핏만 다른 티셔츠를 입힌 그림 (600×800, 흰 배경은 multiply 로 칸 배경에 녹인다) */
export function FitFigure({ fit }: { fit: Fit }) {
  return (
    <img
      src={IMAGES[fit]}
      alt=""
      width={600}
      height={800}
      className="block h-40 w-auto mix-blend-multiply"
    />
  )
}
