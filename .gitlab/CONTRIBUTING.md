# 협업 규칙 (Gitmoji 기반)

커밋 메시지, 브랜치, Merge Request 규칙입니다. 커밋 메시지와 브랜치 이름은 husky 훅이 **자동 검사**합니다.

## 0. 최초 1회 설정

```bash
npm install
```

저장소 루트에서 한 번. 이후 `pre-commit`(브랜치명) → `prepare-commit-msg`(지라 키 자동 완성) → `commit-msg`(형식 검사) 순으로 돕니다. 스크립트는 `scripts/*.cjs`, 타입 목록 단일 소스는 `scripts/commit-types.cjs`.

## 1. 커밋 메시지

```
<gitmoji> <type>: <설명> (지라 키)
```

```
✨ feat: 이메일 인증 요청 API 구현 (S15P31A104-12)
🐛 fix: 인증 코드 만료 판정 오류 수정 (S15P31A104-30)
```

- 설명은 한글/영문 모두 가능, 60자 이내
- 지라 키는 항상 맨 뒤에 괄호로. 브랜치 이름에 키가 있으면 **생략해도 자동으로 붙음**
- **type은 소문자**

### Gitmoji ↔ type

| Gitmoji | Type | 의미 |
|---|---|---|
| ✨ | feat | 새로운 기능 |
| 🐛 | fix | 버그 수정 |
| 📝 | docs | 문서 |
| 💄 | style | 로직 변경 없는 포맷팅 |
| ♻️ | refactor | 리팩토링 |
| ✅ | test | 테스트 |
| 🔧 | chore | 설정, 빌드, 패키지 |
| ⚡️ | perf | 성능 |
| 🔥 | remove | 코드/파일 삭제 |
| 🚑 | hotfix | 긴급 수정 |
| 🚀 | deploy | 배포 |
| 🔀 | merge | 브랜치 병합 |
| ⏪ | revert | 되돌리기 |
| 🎉 | init | 최초 세팅 |
| 🎨 | design | UI/디자인 |

## 2. 브랜치 이름

```
[<플랫폼>/]<type>/<설명(영문 kebab-case)>-<지라 키>
```

```
feat/email-verification-S15P31A104-12
be/fix/verification-code-expiry-S15P31A104-30
```

- 플랫폼(선택): `fe`, `be`, `ai`
- type(필수): 위 표의 type과 동일
- 설명: **영문 소문자 · 숫자 · 하이픈만**. 한글 금지
- 보호 브랜치: `master`, `dev`, `dev-fe`, `dev-be`, `dev-ai`, `release/*` — 지라 키 불필요
- `claude/*` 는 Claude Code 앱 작업 브랜치. 검사 제외, MR 전에 규칙 브랜치로 옮긴다

## 3. Merge Request

- **대상 브랜치**: `master`
- **제목**: 커밋 메시지와 동일 형식
- **템플릿**: 신규 기능 [Feature.md](merge_request_templates/Feature.md) · 버그 [Fix.md](merge_request_templates/Fix.md) · 문서 [Docs.md](merge_request_templates/Docs.md)
- **머지 방식**: Squash 후 머지, 소스 브랜치 삭제
- **관련 이슈**: 지라 키 필수
- **알림**: MR 생성 직후 `node scripts/notify.cjs mr ...` (CLAUDE.md 참조)
