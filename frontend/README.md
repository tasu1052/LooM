# Loom Frontend

React, TypeScript, Vite 기반 PC 우선 반응형 웹.

## 개발

저장소 루트에서 `npm ci`로 Git 훅을 활성화한 다음, 이 폴더에서 실행합니다.

```text
npm ci
npm run dev
```

환경변수 예시는 `.env.example`, 로컬 설정 파일은 `.env.local`을 사용합니다.

## 검증

```text
npm run format:check
npm run lint
npm run build
npm test
```

구조와 세션 연결, API client, MR 알림 사용법은
[FE 공통 기반](../docs/design/frontend-foundation.md)을 참고합니다.
요구사항이 충돌하면 [확정 결정](../docs/DECISIONS.md)을 우선합니다.
