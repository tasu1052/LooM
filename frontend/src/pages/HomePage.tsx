import { SignOutButton } from '../features/auth/components/SignOutButton'
import { PageFrame } from '../shared/ui/PageFrame'

export default function HomePage() {
  return (
    <PageFrame title="나만의 스타일을 만나보세요">
      <p>의상 추천 화면을 준비하고 있어요.</p>
      <SignOutButton />
    </PageFrame>
  )
}
