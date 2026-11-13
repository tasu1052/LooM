import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { AppLayout } from './layouts/AppLayout'
import { AuthLayout } from './layouts/AuthLayout'
import { NotFoundLayout } from './layouts/NotFoundLayout'
import { LandingGate } from './guards/LandingGate'
import { PublicOnly } from './guards/PublicOnly'
import { RequireAuth } from './guards/RequireAuth'
import { RequireOnboarding } from './guards/RequireOnboarding'
import { Spinner } from '../shared/ui/Spinner'
const LandingPage = lazy(() => import('../pages/landing/LandingPage'))
const LoginPage = lazy(() => import('../pages/LoginPage'))
const SignupPage = lazy(() => import('../pages/SignupPage'))
const PasswordResetPage = lazy(() => import('../pages/PasswordResetPage'))
const OnboardingPage = lazy(() => import('../pages/OnboardingPage'))
const HomePage = lazy(() => import('../pages/HomePage'))
const RecommendPage = lazy(() => import('../pages/RecommendPage'))
const ClosetPage = lazy(() => import('../pages/ClosetPage'))
const OutfitsPage = lazy(() => import('../pages/OutfitsPage'))
const OutfitDetailPage = lazy(() => import('../pages/OutfitDetailPage'))
const MypagePage = lazy(() => import('../pages/MypagePage'))
const PersonalColorRediagnosisPage = lazy(() => import('../pages/PersonalColorRediagnosisPage'))
const TryOnPage = lazy(() => import('../pages/TryOnPage'))
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'))
const OAuthCallbackPage = lazy(() => import('../pages/OAuthCallbackPage'))
const SocialSignupPage = lazy(() => import('../pages/SocialSignupPage'))
const PrivacyPage = lazy(() => import('../pages/legal/PrivacyPage'))
const TermsPage = lazy(() => import('../pages/legal/TermsPage'))
// 개발 모드에서만 등록. 운영 빌드에서는 이 import 가 제거된다.
const UiCatalogPage = import.meta.env.DEV ? lazy(() => import('../pages/dev/UiCatalogPage')) : null
const OnboardingPreviewPage = import.meta.env.DEV
  ? lazy(() => import('../pages/dev/OnboardingPreviewPage'))
  : null
const SocialSignupPreviewPage = import.meta.env.DEV
  ? lazy(() => import('../pages/dev/SocialSignupPreviewPage'))
  : null
const MypagePreviewPage = import.meta.env.DEV
  ? lazy(() => import('../pages/dev/MypagePreviewPage'))
  : null
const HomePreviewPage = import.meta.env.DEV
  ? lazy(() => import('../pages/dev/HomePreviewPage'))
  : null
export function AppRouter() {
  return (
    <Suspense fallback={<Spinner label="화면을 불러오고 있어요" className="min-h-dvh" />}>
      <Routes>
        {UiCatalogPage && <Route path="/dev/ui" element={<UiCatalogPage />} />}
        {OnboardingPreviewPage && (
          <Route path="/dev/onboarding-preview" element={<OnboardingPreviewPage />} />
        )}
        {SocialSignupPreviewPage && (
          <Route element={<AuthLayout />}>
            <Route path="/dev/social-signup-preview" element={<SocialSignupPreviewPage />} />
          </Route>
        )}
        {MypagePreviewPage && (
          <Route element={<AppLayout />}>
            <Route path="/dev/mypage-preview" element={<MypagePreviewPage />} />
          </Route>
        )}
        {HomePreviewPage && (
          <Route element={<AppLayout />}>
            <Route path="/dev/home" element={<HomePreviewPage />} />
          </Route>
        )}
        {/* 가드 없음: 로그인 여부와 상관없이 열린다 (Google OAuth 동의 화면 링크) */}
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route element={<PublicOnly />}>
          {/* AuthLayout 밖: 페이지 로딩 스피너와 같은 자리에 보여 하나로 이어진다 */}
          <Route path="/oauth/callback/:provider" element={<OAuthCallbackPage />} />
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/signup/social" element={<SocialSignupPage />} />
            <Route path="/password-reset" element={<PasswordResetPage />} />
          </Route>
        </Route>
        {/* / 는 비로그인이면 랜딩, 로그인이면 /home (온보딩 전이면 RequireOnboarding 이 온보딩으로) — S15P31A104-88 */}
        <Route element={<LandingGate landing={<LandingPage />} />}>
          <Route index element={<Navigate to="/home" replace />} />
        </Route>
        <Route element={<RequireAuth />}>
          <Route path="/onboarding" element={<OnboardingPage />} />
          {/* 온보딩 ③ 과 같은 전체 화면 진단 — 마이페이지에서 진입한다 (spec/07 재진단) */}
          <Route path="/mypage/personal-color" element={<PersonalColorRediagnosisPage />} />
          <Route element={<AppLayout />}>
            <Route element={<RequireOnboarding />}>
              <Route path="/home" element={<HomePage />} />
              <Route path="/recommend" element={<RecommendPage />} />
              <Route path="/closet" element={<ClosetPage />} />
              <Route path="/outfits" element={<OutfitsPage />} />
              {/* 코디 만들기는 옷장 탭으로 합쳐짐(-164). 옛 주소는 내 코디로 (S15P31A104-179) */}
              <Route path="/outfits/new" element={<Navigate to="/outfits" replace />} />
              <Route path="/outfits/:outfitId" element={<OutfitDetailPage />} />
              <Route path="/mypage" element={<MypagePage />} />
              <Route path="/try-on" element={<TryOnPage />} />
            </Route>
          </Route>
        </Route>
        {/* 404 는 세션 상태에 맞는 셸 — 비로그인에 로그인 네비가 보이지 않게 (S15P31A104-138) */}
        <Route element={<NotFoundLayout />}>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
