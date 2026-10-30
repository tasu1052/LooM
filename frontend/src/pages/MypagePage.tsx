import { MypageEntry } from '../features/mypage/components/MypageEntry'
import { useSession } from '../shared/auth/useSession'
export default function MypagePage() {
  const { accessToken } = useSession()
  return <MypageEntry key={accessToken} />
}
