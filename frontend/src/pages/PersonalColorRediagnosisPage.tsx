import { useState } from 'react'
import { useNavigate } from 'react-router'
import { PersonalColorDiagnosis } from '../features/personal-color/components/PersonalColorDiagnosis'
import { updateProfile } from '../features/mypage/api'
import { getErrorMessage } from '../shared/api/errorMessages'
import type { PersonalColor } from '../shared/types/personalColor'

// 마이페이지 "퍼스널 컬러 재진단". 온보딩 ③ 과 같은 진단 화면을 쓰고,
// 결과 저장은 온보딩 전체 저장(USER-02) 대신 USER-03 으로 퍼스널 컬러만 바꾼다 (spec/07).
export default function PersonalColorRediagnosisPage() {
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleConfirm(personalColor: PersonalColor) {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      await updateProfile({ personalColor })
      navigate('/mypage')
    } catch (err) {
      setSaving(false)
      setError(getErrorMessage(err, '퍼스널 컬러를 저장하지 못했어요. 다시 시도해주세요.'))
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PersonalColorDiagnosis
        onBack={() => navigate('/mypage')}
        onConfirm={(personalColor) => void handleConfirm(personalColor)}
        confirming={saving}
        confirmError={error}
      />
    </div>
  )
}
