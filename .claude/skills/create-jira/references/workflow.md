# Loom Jira Creation Workflow

## Connection

The Atlassian MCP app is not installed on `ssafy.atlassian.net` (returns 403). Use the Jira Cloud REST API with credentials from the repository-root `.env`. Load them without echoing values:

```bash
set -a; . ./.env 2>/dev/null; set +a
```

- Site: `$JIRA_SITE` (`https://ssafy.atlassian.net`)
- Project: `$JIRA_PROJECT_KEY` (`S15P31A104`)
- Auth: HTTP Basic `ATLASSIAN_EMAIL:ATLASSIAN_API_TOKEN`
- Read/search/transition endpoints use `/rest/api/3`. **Issue creation uses `/rest/api/2`** so `description` can be a plain wiki-markup string instead of ADF JSON.
- Never print `$ATLASSIAN_API_TOKEN`. If `.env` is missing a value, ask the user to fill it in; do not ask them to paste it in chat.

Verify the connection and discover metadata before drafting:

```bash
# who am I
curl -s -u "$ATLASSIAN_EMAIL:$ATLASSIAN_API_TOKEN" -H "Accept: application/json" \
  "$JIRA_SITE/rest/api/3/myself"
# issue types + fields (find Story Points / Epic link customfield ids here)
curl -s -u "$ATLASSIAN_EMAIL:$ATLASSIAN_API_TOKEN" -H "Accept: application/json" \
  "$JIRA_SITE/rest/api/3/issue/createmeta?projectKeys=$JIRA_PROJECT_KEY&expand=projects.issuetypes.fields"
```

Verified 2026-10-26 (project id `23885`): types `작업`(10002) `스토리`(10001) `버그`(10004) `에픽`(10000) `하위 작업`(10003); priorities `Highest/High/Medium/Low/Lowest`; Story Points `customfield_10031`, 스프린트 `customfield_10020`. Epics are linked via `parent`, not the legacy 에픽 링크 field. Workflow start status is `해야 할 일`.

Any resource whose URL is not `ssafy.atlassian.net` MUST NOT receive Loom data.

## 1. Parse the Request

Use the command arguments and conversation context. If a decision still changes scope, behavior, data ownership, or API compatibility, ask one focused question before drafting. Do not invent implementation details to fill a template.

## 2. Duplicate Search

```bash
curl -s -u "$ATLASSIAN_EMAIL:$ATLASSIAN_API_TOKEN" -H "Accept: application/json" \
  --get "$JIRA_SITE/rest/api/3/search/jql" \
  --data-urlencode "jql=project = $JIRA_PROJECT_KEY AND (summary ~ \"AUTH-01\" OR text ~ \"이메일 인증\") ORDER BY created DESC" \
  --data-urlencode "fields=summary,status,assignee,issuetype,parent"
```

Run several variations. Report candidates before drafting.

## 3. Split by Owning Platform

| Prefix | Scope |
| --- | --- |
| `[FE]` | React/Vite routes, UI, client state, API consumption |
| `[BE]` | Spring APIs, domain behavior, persistence, external integrations (데카르트, 메일) |
| `[AI]` | 퍼스널 컬러 진단, 추천 모델, inference pipelines |
| `[INFRA]` | CI/CD, deployment, repository tooling |

Do not create `[FE/BE]` issues. Each split issue carries its own completion criteria and names siblings under `[참고]` / `[연관 일감]`. If a contract must be agreed first, create the contract-owning issue first.

Labels: platform (`fe`/`be`/`ai`/`infra`) + `loom` + `loom-<domain>` (`auth` · `user` · `rec` · `closet` · `outfit` · `color` · `tryon` · `common`). Decided #65. (Legacy tickets carry `loom-recommendation`; leave them.)

## 4. Select Type and Priority

| Intent | Preferred type |
| --- | --- |
| New user-visible or API behavior | `작업` (team decision #65: no 스토리) |
| Incorrect existing behavior | `버그` |
| Refactor, test, docs, tooling | `작업` |

Priority: `Highest` (outage / security / data loss), `High` (auth defect, contract-breaking blocker), `Medium` (normal work), `Low` (cleanup). Do not hard-code an assignee; assign only when the user asks.

## 5. Draft

Title: `[FE|BE|AI|INFRA] <API-ID if any> <concise Korean summary>`. One outcome per issue, max SP 3; split anything larger. Body follows `docs/JIRA-TEMPLATE.md` exactly.

## 6. Confirmation Gate

```text
📋 Jira 등록 계획

1. 제목: ...
   유형: ...
   우선순위: ...
   라벨: ...
   SP: ...
   설명:
   ...

중복 검색: <terms> / 결과: 없음 | 후보 N건
생성 대상: ssafy.atlassian.net / S15P31A104
이 내용으로 등록할까요?
```

Revise and re-present the full draft on any change. Do not create from a partially superseded draft.

## 7. Create and Report

```bash
set -a; . ./.env 2>/dev/null; set +a
cat > /tmp/issue.json <<'EOF'
{"fields":{
  "project":{"key":"S15P31A104"},
  "summary":"[BE] AUTH-01 인증 이메일 요청 API",
  "issuetype":{"name":"작업"},
  "priority":{"name":"Medium"},
  "labels":["be","task","loom","auth"],
  "parent":{"key":"S15P31A104-2"},
  "customfield_10031":2,
  "description":"[설명]\n\n...\n\n[요구사항]\n\n..."
}}
EOF
curl -s -u "$ATLASSIAN_EMAIL:$ATLASSIAN_API_TOKEN" -H "Content-Type: application/json" \
  -X POST "$JIRA_SITE/rest/api/2/issue" --data @/tmp/issue.json
```

Create prerequisite issues before dependents, then link siblings. **Do not transition status** — `/create-jira` creates backlog work only. Before retrying after a partial failure, search summaries created in this run to avoid duplicates.

Success:

```text
✅ Jira 이슈가 등록됐습니다.
S15P31A104-N | [PREFIX] summary | https://ssafy.atlassian.net/browse/S15P31A104-N
```

Blocked:

```text
JIRA_CREATE_BLOCKED
Completed: 생성된 이슈 또는 없음
Failed: 초안 번호와 실패한 작업
Recovery: 성공 이슈를 중복 생성하지 않는 다음 안전 조치
```

## Issue link direction (Blocks)

`POST /rest/api/3/issueLink` with `{"type":{"name":"Blocks"},"outwardIssue":{"key":A},"inwardIssue":{"key":B}}`
means **A blocks B** (A must finish first). `inwardIssue` is the blocked one.
