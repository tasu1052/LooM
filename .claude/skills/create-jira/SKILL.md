---
name: create-jira
description: Use when a request starts with `/create-jira` or asks to draft, split, or create work items in the Loom `S15P31A104` Jira project (ssafy.atlassian.net).
---

# Loom Create Jira

## Core Contract

Create only well-scoped Loom work items. Separate platform ownership, make completion testable, and never write to an unrelated Jira site.

Jira is reached through the REST API with credentials from the repository-root `.env` (see `references/workflow.md`).

## Required Context

1. Read `references/workflow.md` completely.
2. Read `docs/JIRA-TEMPLATE.md` before drafting.
3. Read only the code the work touches (`backend/src/main/java/com/ssafy/loom/<domain>`, `frontend/src/...`). Do not dump the whole repository.

## Domains (S15P31A104)

API IDs follow the domain prefix. Use it in the issue title after the platform prefix, e.g. `[BE] AUTH-01 인증 이메일 요청 API`.

| 도메인 | 범위 | 담당 | 에픽 |
|---|---|---|---|
| AUTH | 이메일 인증 · 회원가입 · 로그인 · 토큰 재발급 · 비밀번호 재설정 | 미지정 | S15P31A104-2 🔐인증 및 계정관리 |
| USER | 내 정보 · 온보딩 · 프로필 · 비밀번호 변경 | 미지정 | S15P31A104-3 💖사용자 취향 관리 (비밀번호 변경은 -2) |
| REC | 단품/세트 추천 생성 · 결과 조회 · 피드백 | insonggim8 (AI 측) | S15P31A104-4 ✨의류 추천 |
| CLOSET | 옷장 조회 · 단품/세트 추가·삭제 | 미지정 | S15P31A104-5 👕옷장 관리 |
| OUTFIT | 내 코디 조합 CRUD | 미지정 | S15P31A104-6 👗코디 관리 |
| TRYON | 가상 착장 세션 (데카르트 API) | 미지정 | S15P31A104-7 🪞가상 착장 |
| COLOR | 퍼스널 컬러 진단 접수 · 상태/결과 · 프로필 저장 | 김태수 (AI 측) | S15P31A104-8 🎨퍼스널컬러 |
| 공통 | 인프라 · CI/CD · 공통 모듈 | 미지정 | S15P31A104-1 ⌨️공통시스템 |
| 기획 | 명세 · 디자인 · 문서 | 미지정 | S15P31A104-9 📋기획 및 설계 |

Epic keys verified against Jira on 2026-10-26. Owner column lists only what existing tickets show (AI-side assignees); BE/FE owners are unassigned. Do not set an assignee unless the user names one. Always set the epic as `parent` (see workflow §7). If a task spans two domains, split it rather than assigning one person both halves.

Existing tickets use title prefixes `[AI]` `[추천]` `[검증]` `[공통]`. Keep `[FE]` `[BE]` `[AI]` `[INFRA]` for platform, and follow `[검증]` for pure evaluation tasks when the epic already uses it.

## Description Template (Mandatory)

Every issue description MUST follow one of the two templates in `docs/JIRA-TEMPLATE.md`.

- **API 구현 템플릿** — `[설명] [요구사항] [API] [Request] [Response] [DB] [예외]`
- **일반 작업 템플릿** — `[설명] [요구사항] [산출물] [완료 조건] [참고]`

A description that only says what to build, without the constraints and the completion condition, is not an acceptable issue. A teammate must be able to act on the ticket alone. Do not paste document contents into the ticket; link the path instead.

## Story Point Scale (팀 합의)

```
1 = 1시간 이내   2 = 3~4시간   3 = 하루   5 = 이틀   8 = 3일
```

Verified 2026-10-26 for S15P31A104 (project id 23885): Story Points `customfield_10031`, 에픽 링크 `customfield_10014`, 스프린트 `customfield_10020`; issue types 작업 `10002` · 스토리 `10001` · 버그 `10004` · 에픽 `10000` · 하위 작업 `10003`. Epic membership is set with the `parent` field. Re-verify with `createmeta` if a create call rejects a field.

If no work description follows `/create-jira`, ask for it and stop.

## Duplicate Check (Mandatory, before drafting)

Before drafting or creating **any** issue, search the entire `S15P31A104` project for work that already covers the same scope, and stop to report candidates before proceeding.

- Search **across all assignees and all statuses** — never scope the search to the requester's own issues. A backlog item owned by someone else, or an already-`완료` ticket, still makes a new ticket a duplicate.
- Query by concrete identifiers: API ID (`AUTH-01`), endpoint path, class name, feature noun. Run several term variations.
- Inspect the linked Epic's children and any "Relates/Blocks" issues.
- If a candidate duplicate exists, **do not create**. Surface the existing key(s), summary, assignee, status, and the overlap, and ask how to proceed.
- Record the search performed (terms + scope) in the draft.

## Execution Boundary

- Draft first and request confirmation before creating any issue. "바로 등록해" counts as approval.
- Discover issue types, priorities, and fields at runtime. The snapshot in `references/workflow.md` is a convenience to verify, not a source of truth.
- Create only under `https://ssafy.atlassian.net`, project `S15P31A104`. If that site is unavailable, return the finished draft and the exact blocker. Never substitute another site.
- Never print token values from `.env`.

## Notification (Mandatory on completion transition)

When you transition an issue to 완료, send a Mattermost notification immediately after — one per issue, never batched.

```bash
node scripts/notify.cjs jira --key "S15P31A104-15" --title "<summary>" --assignee "<name>"
```

Never call the webhook URL directly and never hand-write the message. The script is the only allowed path. It reads `MM_WEBHOOK_URL` from the repository-root `.env`.

Creating or updating an issue does **not** trigger a notification. Only the transition to 완료 does.

## Completion

Return every created issue key, summary, and URL. If creation does not occur, return the complete approved draft and clearly identify the remaining action.
