import { Link } from 'react-router'
import { PageFrame } from '../shared/ui/PageFrame'

export default function NotFoundPage() {
  return (
    <PageFrame title="페이지를 찾을 수 없어요">
      <Link to="/">홈으로 돌아가기</Link>
    </PageFrame>
  )
}
