---
name: write-api-spec
description: Use when a request starts with `/write-api-spec` or asks to write, fill in, review, or fix API specifications for a Loom domain document (docs/api/auth.md · user.md · rec.md · closet.md · outfit.md · color.md · tryon.md).
---

# Loom API 명세 작성

## 목적

담당자가 누구든 **같은 템플릿 · 같은 공통계약 · 같은 Enum/ErrorCode** 로 명세가 나오게 만든다.

## 인자

```
/write-api-spec auth      AUTH   인증 (AUTH-01~07)
/write-api-spec user      USER   내 정보·온보딩 (USER-01~04)
/write-api-spec rec       REC    추천 (REC-01~04)
/write-api-spec closet    CLOSET 옷장 (CLOSET-01~05)
/write-api-spec outfit    OUTFIT 코디 조합 (OUTFIT-01~05)
/write-api-spec color     COLOR  퍼스널 컬러 (COLOR-01~03)
/write-api-spec tryon     TRYON  가상 착장 (TRYON-01~04)
```

인자가 없으면 어느 도메인인지 묻고 멈춘다. **추측해서 아무 도메인이나 쓰지 않는다.**
인자 뒤에 API ID 를 붙이면 (`/write-api-spec auth AUTH-01 AUTH-02`) 그 API 만 쓴다.

---

## 필수 선행 로드

작성 **전에** 반드시 읽는다.

1. **`docs/API.md`** — 공통 응답 · 인증 · 비동기 작업 · Enum · ErrorCode · 활성 API 목록
2. **`docs/api/README.md`** — 상세 명세 템플릿 · 파일 규칙
3. **`docs/api/<도메인>.md`** — 있으면 읽는다. 없으면 새로 만든다 (맨 위 담당 API 표, 맨 아래 체크리스트)
4. 같은 도메인의 기존 코드 — `backend/src/main/java/com/ssafy/loom/<domain>` 이 있으면 Controller · DTO 를 읽고 명세와 어긋나지 않게 한다

`docs/` 전체를 읽지 않는다. 다른 도메인 파일은 **내 응답이 그 도메인 필드를 참조할 때만** 연다.

---

## 절대 규칙

| | 규칙 |
|---|---|
| **공통 응답 래퍼** | 모든 응답 `{ success, code, message, data, timestamp }`. 성공·실패 동일 |
| **Base URL** | `/api/v1/...` |
| **성공 code** | `<DOMAIN>_<ACTION>_SUCCESS` 형식 (`AUTH_LOGIN_SUCCESS`). 임의로 짓지 않는다 |
| **Enum** | `docs/API.md` 4장 값만. 새 값이 필요하면 **API.md 에 먼저 추가**하고 사용자에게 알린다 |
| **ErrorCode** | `docs/API.md` 5장 코드만. 새 코드도 같은 방식 |
| **비동기 API** | COLOR-01 · TRYON-01 은 `202` + `jobId`, 상태 조회는 `JobStatus` enum. API.md 1.5 를 따른다 |
| **날짜** | `2026-10-26` · `2026-10-26T15:30:00+09:00` |
| **파일 분할** | 완성 파일 200줄 초과 시 하위 도메인으로 분리. 줄 수 기준 |
| **Secret 금지** | `{accessToken}` 같은 변수명만 |
| **TBD 허용** | 안 정한 값은 추측하지 않고 `TBD` |
| **URI 변경 금지** | `docs/API.md` 3장에 URI 가 이미 있으면 그대로. 바꾸려면 사용자에게 알리고 멈춘다 |

---

## 작성 절차

### 1. 담당 API 확인

`docs/API.md` 3장에서 이 도메인의 ID · 이름 · Method 를 가져온다. URI 가 `TBD` 면 RESTful 하게 제안하되 **초안임을 표시**하고, 작성 후 3장에도 같은 URI 를 써넣는다.

### 2. API 하나씩 템플릿대로

`docs/api/README.md` 의 템플릿 블록을 복사해 채운다. **한 API 도 절을 생략하지 않는다.** AI 를 쓰지 않는 API 는 `AI 메모` 절만 삭제.

제목은 `## <ID> <이름>` (`## AUTH-01 인증 이메일 요청`).

### 3. 처리 기준은 판단 기준을 적는다

"검증한다" 가 아니라 **무엇을 어떤 기준으로**. 예:
- 인증 코드 유효 5분, 5회 실패 시 코드 무효화
- 같은 이메일 재요청은 60초 제한, 제한 중이면 `429`? → ErrorCode 에 없으면 **API.md 에 추가 제안 후** 사용

### 4. 자가 검증

- 작성한 모든 `code` 값이 `docs/API.md` 4·5장에 있는가
- URI · Method 가 3장과 일치하는가
- 다른 도메인 필드를 참조했다면 그 도메인 파일의 이름을 그대로 썼는가
- 도메인 파일 꼬리 `## 체크리스트` 를 한 줄씩 실제 확인

### 5. `docs/API.md` 갱신

3장 상태를 `시작 전` → `진행 중`(명세 작성됨) 으로, URI 를 채운다. 새 Enum · ErrorCode 를 추가했으면 4·5장에 반영.

---

## 하지 말 것

- `docs/` 전체 읽기
- **다른 도메인 파일 수정** — 필요하면 사용자에게 알리고 멈춘다
- Enum · ErrorCode 를 API.md 에 없는 값으로 지어내기
- 템플릿 절 생략 — "단순해서" 는 이유가 아니다
- 공통 응답 래퍼 빼기

---

## 완료 보고

작성한 API 개수 · 파일 경로 · `docs/API.md` 변경 내역 · 새로 추가한 Enum/ErrorCode · **체크리스트 미충족 항목**. 미충족이 없으면 없다고 적는다.
