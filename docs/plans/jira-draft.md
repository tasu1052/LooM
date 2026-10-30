# Jira 일감 목록 (2026-10-26 등록 완료 · 42건 · -29 ~ -70)

기준: [schedule.md](schedule.md) · 현재 Jira 26건(에픽 1~9, AI 17~28). **AI 측 기존 티켓은 손대지 않는다.** 아래는 BE · FE · Infra · 공통 신규분.
Jira 본문은 `docs/JIRA-TEMPLATE.md` 형식으로 등록됨. 이 표는 색인. 상태는 Jira 가 정본.

SP: 1=1h · 2=반나절 · 3=하루 · 5=이틀. 라벨: 플랫폼(`be`/`fe`/`infra`) + `loom` + 도메인.

## 중복 검사 결과

| 계획 항목 | 기존 티켓 | 처리 |
|---|---|---|
| 크롤링 | -18 "이미 저장된 크롤링 데이터", -28 GCS 업로드 | **신규 크롤러 티켓 없음.** BE 는 적재 API 만 |
| Jev 스코어링 · 추천 순위 | -17 · -19 · -20 · -21 · -22 | AI 측 그대로. BE 는 호출 어댑터만 |
| 퍼컬 모델 | -23 ~ -27 | AI 측 그대로. **FastAPI 서빙 엔드포인트 티켓은 없음** → 신규 (김태수) |
| Lucy VTON | 없음 | 신규 (김인송) |
| 온보딩 사진 고르기 산식 | 없음 | 신규 (김인송) |
| API 명세서 | -15 진행 중 | 도메인별 `/write-api-spec` 은 -15 하위로 묶지 않고 각 구현 티켓 요구사항에 포함 |

확정: 선호 핏은 `Fit` SLIM/STANDARD/OVER — 의류 fit 과 공용 (#51, 구 FitPreference). 유형 전부 `작업`, 라벨 `<platform>` + `loom` + `loom-<domain>` (#65).

---

## W1 · 10/27 ~ 10/31

### 공통 · 인프라 (에픽 -1 ⌨️공통시스템)

| # | 제목 | 담당 | SP | 핵심 요구 | 완료 조건 |
|---|---|---|---|---|---|
| [C1 29](https://ssafy.atlassian.net/browse/S15P31A104-29) | [INFRA] docker-compose 로컬 환경 (Postgres · Spring · FastAPI · FE) | 김상현 | 3 | `docker compose up` 한 번에 4개 기동, `.env.example` 기준 | 전원 로컬에서 기동 확인 (M0) |
| [C2 30](https://ssafy.atlassian.net/browse/S15P31A104-30) | [INFRA] GCS 버킷 · 서비스 계정 · 환경변수 | 김상현 | 2 | 의류 이미지 · 퍼컬 임시 업로드용 버킷 분리, 키는 환경변수 | BE 에서 업로드 · 공개 URL 발급 1회 성공 |
| [C3 31](https://ssafy.atlassian.net/browse/S15P31A104-31) | [INFRA] GitLab CI — 빌드 · Spotless · ESLint · 테스트 | 김상현 | 3 | MR 마다 backend `spotlessCheck` + `test`, frontend `lint` + `build` | MR 파이프라인 녹색/적색 표시 |
| [C4 32](https://ssafy.atlassian.net/browse/S15P31A104-32) | [INFRA] 배포 서버 1차 + HTTPS | 김상현 | 5 | 서버 1대, 도메인, 인증서. **웹캠은 https 필수** | https 로 FE · BE · FastAPI 응답 |
| [C5 33](https://ssafy.atlassian.net/browse/S15P31A104-33) | [BE] global 모듈 — ApiResponse · BusinessException · ErrorCode · RestControllerAdvice | 이영주 | 2 | `docs/API.md` 1.2 · 5장 그대로. ErrorCode enum 에 HTTP · code · message | 샘플 컨트롤러로 성공/실패 응답 형식 테스트 통과 |
| [C6 34](https://ssafy.atlassian.net/browse/S15P31A104-34) | [BE] Spring Security · JWT 필터 (access 30분 · refresh 14일) | 이영주 | 3 | 공개 API 화이트리스트, 401/403 을 래퍼로 | 토큰 없음 · 만료 · 위조 각각 401 테스트 |
| [C7 35](https://ssafy.atlassian.net/browse/S15P31A104-35) | [BE] 의류 데이터 적재 — items · item_scores 스키마 + GCS 데이터셋 임포트 | 채원찬 | 3 | -28 의 category.jsonl 을 읽어 DB 적재. 카테고리 TOP · BOTTOM · OUTER | 적재 건수 로그, 샘플 조회 쿼리 |
| [C8 36](https://ssafy.atlassian.net/browse/S15P31A104-36) | [FE] 프로젝트 골격 — 라우팅 · 레이아웃 · API client · 토큰 저장 · 401 재발급 | 송민우 | 3 | `app/ pages/ features/ shared/` (CODE-STYLE), 래퍼 해제, 재발급 1회 재시도 | 로그인 후 보호 라우트 진입 · 만료 시 재발급 동작 |
| [C9 37](https://ssafy.atlassian.net/browse/S15P31A104-37) | [FE] 공통 UI — Button · Input · Modal · Spinner · Toast · 카드 | 송민우 | 2 | `shared/ui`, 도메인 모름 | 스토리 없이 샘플 페이지에서 확인 |

### 인증 (에픽 -2 🔐)

| # | 제목 | 담당 | SP | 핵심 요구 | 완료 조건 |
|---|---|---|---|---|---|
| [A1 38](https://ssafy.atlassian.net/browse/S15P31A104-38) | [BE] AUTH-01/02 인증 이메일 요청 · 코드 확인 (Gmail SMTP) | 이영주 | 3 | 6자리 · 5분 · 60초 재요청 · 5회 실패 무효 (#12), `purpose` SIGNUP/RESET (#16) | 명세 `api/auth.md` 작성 + 단위 테스트 (만료 · 횟수) |
| [A2 39](https://ssafy.atlassian.net/browse/S15P31A104-39) | [BE] AUTH-03 회원가입 · AUTH-04 로그인 | 이영주 | 2 | 인증된 이메일만, 비번 8자 영문+숫자 (#13), 닉네임 중복 허용 (#14), 자동 로그인 없음 (#15), `onboardingCompleted` 반환 | 통합 테스트 가입→로그인 |
| [A3 40](https://ssafy.atlassian.net/browse/S15P31A104-40) | [BE] AUTH-05 비밀번호 재설정 · AUTH-06 재발급 · AUTH-07 로그아웃 | 이영주 | 2 | refresh 회전, 재설정 시 refresh 전부 무효 | 테스트 3개 |
| [A4 41](https://ssafy.atlassian.net/browse/S15P31A104-41) | [FE] 회원가입 · 로그인 · 비밀번호 찾기 화면 | 송민우 | 3 | 인증 타이머(expiresIn) · 재요청 60초 · 에러 메시지 ErrorCode 매핑 | 목업(-13) 기준, M1 e2e |

### 사용자 (에픽 -3 💖)

| # | 제목 | 담당 | SP | 핵심 요구 | 완료 조건 |
|---|---|---|---|---|---|
| [U1 42](https://ssafy.atlassian.net/browse/S15P31A104-42) | [BE] USER-01 내 정보 · USER-02 온보딩 저장 | 이영주 | 2 | Gender · Fit · AgeGroup(3구간) · styles/situations · personalColor, PUT 전체 교체 | 테스트 |
| [U2 43](https://ssafy.atlassian.net/browse/S15P31A104-43) | [FE] 온보딩 ① 기본 정보 화면 + 미완료 가드 (409 → 온보딩) | 송민우 | 2 | 스킵 없음 (#22) | M1 e2e |

### AI 서빙 (에픽 -8 🎨 / -4 ✨ / -7 🪞)

| # | 제목 | 담당 | SP | 핵심 요구 | 완료 조건 |
|---|---|---|---|---|---|
| [S1 44](https://ssafy.atlassian.net/browse/S15P31A104-44) | [AI] FastAPI `/color/diagnose` 퍼컬 진단 엔드포인트 | 김태수 | 3 | 사진 1장 → 12톤 + confidence. 얼굴 미검출 사유 코드 | curl 1회 성공, 응답 스키마 `api/color.md` BE↔AI 절 |
| [S2 45](https://ssafy.atlassian.net/browse/S15P31A104-45) | [AI] Lucy VTON PoC — 웹캠 → 합성 영상 1회 | 김인송 | 5 | 연동 형태(직결/경유 · 시그널링 · 의상 전달) 확정, DECISIONS 등록 | 10/31 데모. 실패 시 11/3 대안 결정 |

---

## W2 · 11/3 ~ 11/7

### 사용자 · 퍼컬 (에픽 -3 / -8)

| # | 제목 | 담당 | SP | 핵심 요구 | 완료 조건 |
|---|---|---|---|---|---|
| [U3 46](https://ssafy.atlassian.net/browse/S15P31A104-46) | [AI] 온보딩 사진 고르기 — 사진 풀 · 태깅 · 점수 산식 | 김인송 | 3 | N 중 M 선택 → Style 4 · Situation 6 점수. 산식 문서화 | `style_photos` 시드 + 산식 함수 + 테스트 |
| [U4 47](https://ssafy.atlassian.net/browse/S15P31A104-47) | [BE] USER-02 온보딩 ② 선택 기록 저장 · 점수 산출 · USER-03 프로필 변경 · USER-04 비번 · USER-05 탈퇴 | 이영주 | 3 | 점수는 서버 계산(U3 산식), 탈퇴 soft (#18) | 테스트 |
| [U5 48](https://ssafy.atlassian.net/browse/S15P31A104-48) | [FE] 온보딩 ② 사진 고르기 화면 | 송민우 | 3 | N 중 M 선택 UI, 선택 수 제한 | M2 e2e |
| [U6 49](https://ssafy.atlassian.net/browse/S15P31A104-49) | [FE] 마이페이지 — 조회 · 프로필 · 비번 · 탈퇴 · 재진단 진입 | 송민우 | 3 | PATCH 부분 변경, 스타일 변경은 ② 재실행 | |
| [P1 50](https://ssafy.atlassian.net/browse/S15P31A104-50) | [BE] COLOR-01/02/03 — 비동기 job · FastAPI 호출 · 사진 삭제 · 프로필 저장 | 이영주 | 3 | 202+jobId, 폴링, DONE 후 사진 삭제 (#39), COLOR-03 은 jobId 만 (#40) | 통합 테스트 (FastAPI mock) |
| [P2 51](https://ssafy.atlassian.net/browse/S15P31A104-51) | [FE] 온보딩 ③ 퍼컬 — 촬영 가이드 · 웹캠 캡처 · 폴링 · 결과(12톤 · 확신도 · 팔레트) | 김태수 | 3 | 팔레트 정적 테이블 FE 상수 (#42) | M2 e2e |

### 추천 (에픽 -4 ✨)

| # | 제목 | 담당 | SP | 핵심 요구 | 완료 조건 |
|---|---|---|---|---|---|
| [R1 52](https://ssafy.atlassian.net/browse/S15P31A104-52) | [AI] FastAPI `/recommend/step` — 단계별 후보 8개 (사용자 점수 · 앞 단계 선택 · 상황 · 피드백 가중치) | 김인송 | 5 | -20 · -21 을 API 로 노출. 응답 ≤ 2초 | curl, 응답 스키마 `api/rec.md` BE↔AI 절 |
| [R2 53](https://ssafy.atlassian.net/browse/S15P31A104-53) | [BE] REC-01/02 단계별 추천 세션 · 단계 · 후보 저장 + AI 어댑터 | 채원찬 | 3 | `recommend_sessions` · `recommend_steps`, 상의 · 하의 필수 (#45), AI 실패 503 | 통합 테스트 (AI mock) |
| [R3 54](https://ssafy.atlassian.net/browse/S15P31A104-54) | [BE] REC-03/04 피드백 등록 · 변경 · 취소 | 채원찬 | 1 | (user, item) unique, AI 호출 시 전달 | 테스트 |
| [R4 55](https://ssafy.atlassian.net/browse/S15P31A104-55) | [FE] 단계별 추천 화면 — 상황 태그 · 단계 진행 · 후보 8카드 · 좋아요/별로 · 완성 | 채원찬 | 5 | 가격 · 구매 링크 노출 (#24), 건너뛰기 (#45) | M2 e2e |

### 옷장 · 코디 (에픽 -5 👕 / -6 👗)

| # | 제목 | 담당 | SP | 핵심 요구 | 완료 조건 |
|---|---|---|---|---|---|
| [W1 56](https://ssafy.atlassian.net/browse/S15P31A104-56) | [BE] CLOSET-01~05 — 조회(단품/세트 필터) · 단품 추가 · 세트 추가(구성 단품 동반) · 삭제(soft) | 채원찬 | 3 | #31 #33 | 테스트 |
| [W2 57](https://ssafy.atlassian.net/browse/S15P31A104-57) | [BE] OUTFIT-01~05 코디 CRUD (TOP · BOTTOM 필수, 슬롯당 1) | 채원찬 | 2 | #32, 옷장 단품만 | 테스트 |
| [W3 58](https://ssafy.atlassian.net/browse/S15P31A104-58) | [FE] 옷장 화면 — 단품/세트 탭 · 카테고리 필터 · 삭제 · 세트 담기 | **김태수** | 3 | 채원찬 W2 분산 | M2 e2e |
| [W4 59](https://ssafy.atlassian.net/browse/S15P31A104-59) | [FE] 코디 만들기 · 목록 · 상세 · 수정 · [입어보기] 진입 | 채원찬 | 3 | | M2 e2e |

### 착장 (에픽 -7 🪞)

| # | 제목 | 담당 | SP | 핵심 요구 | 완료 조건 |
|---|---|---|---|---|---|
| [T1 60](https://ssafy.atlassian.net/browse/S15P31A104-60) | [AI] Decart 착장 준비 — 상품 try-on 프롬프트 사전 생성 · 이미지 CORS | 김인송 | 5 | FE ↔ Decart 직통 (#59), 프롬프트 · 이미지 접근 | 프롬프트와 CORS 확인 |
| [T2 61](https://ssafy.atlassian.net/browse/S15P31A104-61) | [BE] TRYON-01 Decart 단기 토큰 발급 (세션 API 폐기) | 송민우 | 3 | #59·#78·#79, 토큰 TTL 30초와 세션 최대 30초 | [구현·검증 계획](tryon-token.md) |
| [T3 62](https://ssafy.atlassian.net/browse/S15P31A104-62) | [FE] 착장 화면 — 웹캠 권한 · Decart SDK 직통 연결 · 코디 목록 | 김태수 | 5 | 최대 30초 종료 · 연결 정리 · 자동 재연결 없음 (#77·#79) | 로컬 연결 및 종료 확인 |

### 인프라

| # | 제목 | 담당 | SP | 핵심 요구 | 완료 조건 |
|---|---|---|---|---|---|
| [C10 63](https://ssafy.atlassian.net/browse/S15P31A104-63) | [INFRA] master 머지 시 자동 배포 (BE · FE · FastAPI) | 김상현 | 3 | C3 파이프라인 확장 | 머지 → 5분 내 반영 |
| [C11 64](https://ssafy.atlassian.net/browse/S15P31A104-64) | [INFRA] 로그 · 헬스체크 · FastAPI 타임아웃 · 모니터링 최소 | 김상현 | 2 | `/actuator/health`, FastAPI `/health` | 대시보드 또는 로그 확인 절차 문서 |

---

## W3 · 11/10 ~ 11/14

| # | 제목 | 담당 | SP | 핵심 요구 | 완료 조건 |
|---|---|---|---|---|---|
| [T4 65](https://ssafy.atlassian.net/browse/S15P31A104-65) | [공통] 착장 e2e 통합 — FE ↔ BE ↔ FastAPI ↔ Lucy | 김인송 · 김태수 · 송민우 | 5 | 배포 서버 https 에서 | 11/12 동결 전 시연 1회 |
| [Q1 66](https://ssafy.atlassian.net/browse/S15P31A104-66) | [공통] QA 시나리오 작성 · 교차 테스트 배정 | 김상현 | 2 | 핵심 경로 1개 + 화면별 | 시나리오 문서, 담당표 |
| [Q2 67](https://ssafy.atlassian.net/browse/S15P31A104-67) | [공통] 시드 데이터 · 데모 계정 · 시연 흐름 확정 | 김상현 | 3 | 온보딩 완료 계정, 옷장 · 코디 미리 채움 | 데모 계정으로 핵심 경로 통과 |
| [Q3 68](https://ssafy.atlassian.net/browse/S15P31A104-68) | [공통] 버그 트리아지 · 수정 (11/13 ~ 11/14) | 전원 | — | 버그는 `버그` 유형으로 개별 등록 | 동결 후 Critical 0 |
| [D1 69](https://ssafy.atlassian.net/browse/S15P31A104-69) | [공통] 발표 PPT 초안 → 최종 (기획 · 아키텍처 · 시연) | 김인송 | 5 | 11/13 초안, 11/17 최종 | 리허설 2회 |
| [D2 70](https://ssafy.atlassian.net/browse/S15P31A104-70) | [공통] 시연 영상 백업 녹화 · 배포 동결 | 김상현 | 1 | 11/17 | 영상 파일 |

---

## 집계

| 담당 | 티켓 | SP 합 |
|---|---|---|
| 이영주 | C5 C6 A1 A2 A3 U1 U4 P1 | 20 |
| 채원찬 | C7 R2 R3 R4 W1 W2 W4 | 20 |
| 송민우 | C8 C9 A4 U2 U5 U6 T2 | 19 |
| 김태수 | S1 P2 W3 T3 (+ 기존 -23~-27) | 14 |
| 김인송 | S2 U3 R1 T1 D1 (+ 기존 -17~-22, -28) | 23 |
| 김상현 | C1 C2 C3 C4 C10 C11 Q1 Q2 D2 | 24 |

16 영업일 ≈ SP 48/인 상한. 전원 여유 있음 → 버그 · 통합 · 기존 AI 티켓 몫.

## 등록 규칙 (확정)

- 유형 전부 `작업`
- 라벨: `be`/`fe`/`ai`/`infra` + `loom` + `loom-<domain>` (auth · user · rec · closet · outfit · color · tryon · common)
- 에픽은 `parent`, SP는 `customfield_10031`
- 버그는 발생 시 개별 등록 (Q3 는 묶음 아님)
