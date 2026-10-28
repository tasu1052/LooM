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
- 보호 브랜치: `master`, `FE-main`, `BE-main`, `release/*` — 지라 키 불필요
- `claude/*` 는 Claude Code 앱 작업 브랜치. 검사 제외, MR 전에 규칙 브랜치로 옮긴다

## 3. Merge Request

- **대상 브랜치**: 항상 `master`. FE · BE · docs 전부 같은 곳으로 모인다. `FE-main` · `BE-main` 에 MR 을 올리지 않는다
- **제목**: 커밋 메시지와 동일 형식
- **템플릿**: 신규 기능 [Feature.md](merge_request_templates/Feature.md) · 버그 [Fix.md](merge_request_templates/Fix.md) · 문서 [Docs.md](merge_request_templates/Docs.md)
- **머지 방식**: Squash 후 머지, 소스 브랜치 삭제
- **관련 이슈**: 지라 키 필수
- **알림**: MR 생성 직후 `node scripts/notify.cjs mr ...` (CLAUDE.md 참조)

## 4. 배포

`FE-main` · `BE-main` 은 **배포 포인터**다. 개발은 전부 `master` 에서 끝내고, 배포할 때 `master` 를 그대로 밀어 넣는다.

```
개발:  master → <작업 브랜치> → MR → master
배포:  master → FE-main (frontend/ 바뀐 것만 Amplify)
       master → BE-main (backend/ · backend_ai/ 바뀐 것만 ECR · EC2)
```

```bash
git fetch origin
git push origin origin/master:FE-main   # 프론트 배포
git push origin origin/master:BE-main   # 백엔드 · AI 배포
```

- fast-forward 만. `FE-main` · `BE-main` 에 직접 커밋하거나 MR 을 받지 않는다 (갈라지면 다음 FF 가 거부됨)
- Jenkins 는 두 브랜치 push 에만 반응한다. 배포된 커밋 이후 자기 폴더가 안 바뀌었으면 건너뛴다 (`backend/Jenkinsfile` · `frontend/Jenkinsfile`)
- 두 브랜치는 `master` 의 과거 시점일 뿐이라 FE 커밋이 `BE-main` 에 들어가도 무해하다
- 배포 시점은 담당자가 고른다: 기능 동결 · 리허설 전엔 `master` 를 먼저 확인하고 민다
