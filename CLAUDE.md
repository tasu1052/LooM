# CLAUDE.md

Loom — 온보딩 정보 기반 의상 추천 + AI 가상 착장 서비스.
`backend/` Spring Boot 4 · Java 21 · JPA · PostgreSQL, `backend_ai/` FastAPI, `frontend/` React 19 · Vite · TypeScript.

## 스킬

| 스킬 | 언제 쓰나 |
|---|---|
| `/write-api-spec <도메인>` | API 명세를 쓰거나 채울 때. `docs/API.md` 공통계약·Enum·ErrorCode 와 `docs/api/README.md` 템플릿을 강제 |
| `/create-jira <작업 설명>` | Jira 일감을 만들 때. 중복 검사 후 `docs/JIRA-TEMPLATE.md` 형식으로 초안 → 승인 → 등록 |

Jira 접근에 저장소 루트 `.env`가 필요합니다. `.env.example`을 복사해 채우세요.

## 에이전트

| 에이전트 | 역할 |
|---|---|
| `jira-planner` | 플랫폼·도메인 기준으로 일감을 쪼개고 완료 기준을 검증 (읽기 전용) |
| `mr-creator` | 검증된 브랜치를 규칙에 맞는 MR 로 발행 + 알림. **머지는 하지 않음** |

## 알림

MR 을 올리거나 Jira 를 완료로 전환하면 **반드시** 팀 Mattermost 채널에 알립니다.
직접 `curl` 로 웹훅을 치거나 메시지를 손으로 쓰지 않습니다. 여러 티켓을 완료했으면 티켓마다 한 번씩 보냅니다.

```bash
node scripts/notify.cjs mr   --title "..." --author "..." --reviewers "..." --url "..."
node scripts/notify.cjs jira --key "S15P31A104-15" --title "..." --assignee "..."
```

`.env` 에 `MM_WEBHOOK_URL` 이 있어야 동작합니다. `--dry-run` 으로 내용만 확인할 수 있습니다.

## 작업 시작 전

1. `docs/INDEX.md` — 문서 지도와 문서 규칙. `docs/DECISIONS.md` — 확정 결정, 스펙과 다르면 여기가 맞음
2. `docs/API.md` — 공통 계약과 활성 API 27개. API 작업이면 여기부터
3. 내 화면 스펙 `docs/spec/NN-*.md` 와 도메인 문서 `docs/api/<domain>.md` 하나씩
4. `docs/` 전체를 읽지 않습니다

## 커밋 · 브랜치 · MR · 코드 스타일

규칙은 `.gitlab/CONTRIBUTING.md`, 코드 규칙은 `docs/CODE-STYLE.md`.
루트에서 `npm install` 한 번 하면 husky 훅이 브랜치명과 커밋 메시지를 자동 검사하고, 브랜치의 지라 키를 커밋 메시지에 붙입니다.
커밋 전 `./gradlew spotlessApply` (backend) · `npm run format` (frontend).

```
✨ feat: 이메일 인증 요청 API 구현 (S15P31A104-12)
feat/email-verification-S15P31A104-12
```
