import { MypageEntry } from '../features/mypage/components/MypageEntry'
import { LookPicker } from '../features/onboarding/components/LookPicker'
import { useSession } from '../shared/auth/useSession'
export default function MypagePage() {
  const { accessToken } = useSession()
  return <MypageEntry key={accessToken} renderLookPicker={(props) => <LookPicker {...props} />} />
}
