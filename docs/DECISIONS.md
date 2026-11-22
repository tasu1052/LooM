# 확정된 결정

스펙 문서와 다르면 **여기가 맞습니다.** 결정을 바꿀 때는 지우지 말고 상태를 `변경됨 → #N` 으로 바꾸고 새 번호를 추가합니다.

형식: `#N` · 날짜 · 결정 · 이유/비고 · 영향 문서

---

## 확정

### 세팅 · 공통

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 1 | 10-22 | 백엔드 Spring Boot 4.1 · Java 21 · JPA · PostgreSQL | 초기 세팅 | `backend/` |
| 2 | 10-22 | 프론트 React 19 · Vite · TypeScript | 초기 세팅 | `frontend/` |
| 3 | 10-26 | ~~인증은 헤더 Bearer, access 30분 · refresh 14일 · refresh 는 응답 body~~ | **변경됨 → #53** | [API.md 1.3](API.md) |
| 4 | 10-26 | 퍼컬 진단(COLOR)은 접수 → 상태 조회 비동기 | AI 호출 길다 | [API.md 1.4](API.md) |
| 5 | 10-26 | ~~모든 API 응답 `{ success, code, message, data, timestamp }`~~ | **변경됨 → #52** | [API.md 1.2](API.md) |
| 6 | 10-26 | 문서는 `docs/` Git 정본, 규칙은 [INDEX.md](INDEX.md) | | 전체 |
| 7 | 10-26 | Jira · MR · 알림은 `.claude/skills` · `scripts/notify.cjs` 로 통일 | | `CLAUDE.md` |
| 8 | 10-26 | **PC 우선** 반응형 웹 | 웹캠 착장 | `frontend/` |
| 9 | 10-26 | AI 는 FastAPI 서버 1대. 퍼컬 · 추천 스코어링 · 착장 전부 여기. Spring 이 호출 | `init/backend-ai-fastapi` 브랜치 | 아키텍처 |
| 10 | 10-26 | 이미지 저장소 **GCS** | | COLOR · 의류 이미지 |
| 11 | 10-26 | ~~삭제는 전부 **soft delete** (`deleted_at`)~~ | **변경됨 → #60** | [erd.md](design/erd.md) |

### 인증 · 회원

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 12 | 10-26 | 인증 코드 유효 5분 · 재요청 60초 · 실패 5회면 코드 무효 | | AUTH-01/02 |
| 13 | 10-26 | 비밀번호 8자 이상, 영문+숫자 | | AUTH-03 · USER-04 |
| 14 | 10-26 | 닉네임 **중복 허용** | | AUTH-03 · USER-03 |
| 15 | 10-26 | 가입 후 자동 로그인 없음 → 로그인 화면으로 | | [spec/01](spec/01-auth.md) |
| 16 | 10-26 | 비밀번호 찾기는 AUTH-01/02 인증 플로우 재사용 | | AUTH-05 |
| 17 | 10-26 | 이메일 발송 Gmail SMTP | | BE 설정 |
| 18 | 10-26 | ~~회원 탈퇴 추가 (soft delete)~~ | **변경됨 → #63** (보류) | API 목록에 USER-05 |
| 70 | 10-28 | 비밀번호 특수문자 **허용, 필수 아님** (영문 1 + 숫자 1 필수, 공백 · 비ASCII 금지). 비밀번호 찾기에서 미가입 이메일은 **404 로 알린다** (가입 여부 비노출보다 안내 우선) | #13 보완 | [api/auth.md](api/auth.md) · AUTH-01/03/05 |
| 71 | 10-28 | 인증 코드 · verificationToken 은 서버 비밀키 HMAC 으로 `email_verifications.secret_hash` 에만 저장. verificationToken 은 일회용 랜덤값, 유효 **10분**, 사용 시 `consumed_at` | 서명 토큰 대신 DB 방식 — 재사용 차단이 쉬움 | [api/auth.md](api/auth.md) · AUTH-02/03/05 |
| 72 | 10-28 | ~~dev · test 프로필은 인증 메일 대신 **서버 로그에 코드 출력**. prod 만 Gmail SMTP~~ | **변경됨 → #76** | AUTH-01 · BE 설정 |

### 온보딩 · 프로필

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 19 | 10-26 | ~~온보딩 항목: 연령대 · 성별 · 키 · 몸무게 · 선호 핏(#51) · 선호 스타일 · 자주 입는 상황 · 퍼스널 컬러~~ | 성별·연령대 수집 위치 **변경됨 → #73**, 나머지 온보딩 항목 유지 | USER-02 · [spec/02](spec/02-onboarding.md) |
| 20 | 10-26 | Enum: `Style` FORMAL_CLASSIC · CASUAL_DAILY · STREET_HIPHOP · AMEKAJI_GORPCORE / `Situation` DAILY · WORK · FORMAL · DATE · EXERCISE · TRAVEL / ~~`AgeGroup` TEENS ~ SIXTIES_PLUS~~ | AgeGroup **변경됨 → #50** | [API.md 4장](API.md) |
| 21 | 10-26 | ~~스타일 · 상황은 사진 고르기로 **점수**를 만든다~~ | **변경됨 → #49** | USER-02 · 추천 입력 |
| 22 | 10-26 | 온보딩 스킵 없음. 미완료면 추천 진입 불가 | | FE 가드 |
| 23 | 10-26 | 퍼스널 컬러 진단은 **온보딩 안**의 한 단계 | 별도 메뉴 아님. 재진단은 마이페이지에서 | [spec/02](spec/02-onboarding.md) · [spec/06](spec/06-personal-color.md) |

### 추천 · 의류 데이터

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 24 | 10-26 | 의류 데이터는 **무신사 크롤링**. 가격 · 구매 링크 노출, 결제 없음 | 다른 몰은 추후 · 가격 타입 → #61 | `clothes` 테이블 |
| 25 | 10-26 | ~~의류마다 **Jev** 로 컬럼별 점수 산출 저장. 추천 = 점수 벡터 비교~~ | **변경됨 → #49** | RECOM · AI |
| 26 | 10-26 | **세트 추천 폐기 → 단계별 추천.** ~~상의 → 하의 → (아우터 → 신발 → 모자) 고정 순서~~로 한 단계씩 추천받아 사용자가 고른다. 고른 결과 묶음이 "세트" | 순서 · 단계 범위 **변경됨 → #97** | REC · CLOSET · [spec/03](spec/03-recommend.md) |
| 27 | 10-26 | ~~카테고리 범위: 기본 상의 · 하의 / 1차 추가 아우터 / 2차 추가 신발 · 모자~~ | 단계별 추천 범위 **변경됨 → #97** | `ItemCategory` |
| 28 | 10-26 | 상황 기반 추천은 상황 **태그 선택** 검색 (온보딩 상황에 한정 안 함) | 요청 조건이 온보딩 기본값보다 우선 | RECOM-01 |
| 29 | 10-26 | 같은 조건 재요청 시 AI 판단에 따라 새로 섞임. 결정적 아님 | | RECOM-01 |
| 30 | 10-26 | 피드백은 **가중치 조절 + 기록** | 등록 방식 **변경됨 → #54** | RECOM-03/04 |

### 옷장 · 코디

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 31 | 10-26 | 단계별 추천으로 만든 세트를 옷장에 담으면 **세트 + 구성 단품** 둘 다 들어간다. 담은 세트는 수정 불가 | | CLOSET-03 |
| 32 | 10-26 | ~~코디 필수 슬롯 상의 + 하의~~ 전 슬롯 선택, 슬롯당 1개 | **필수 슬롯 폐기 → #100** | OUTFIT-01 |
| 33 | 10-26 | 옷장에서 단품 삭제해도 코디는 유지 | soft delete 라 참조 가능 | CLOSET-04 |
| 76 | 10-29 | `cody.closet_outfit_id` 는 **NULL 허용**, FK `ON DELETE SET NULL`. 슬롯 조합 코디는 NULL, 세트 유래만 기록. 세트를 지우면 출처만 비우고 코디는 유지 | ERD 열린 질문 확정. #60 연쇄 없음과 일치. Migration V3 | OUTFIT-01 · CLOSET-05 · [api/outfit.md](api/outfit.md) · ERD |

### 가상 착장

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 34 | 10-26 | 데카르트 **Lucy VTON** 모델. 실시간 **웹캠**, 결과는 **WebRTC 실시간 영상** | | TRYON 전체 재설계 |
| 35 | 10-26 | ~~세션 30초, 사용자당 동시 세션 1개~~ | **변경됨 → #59**. 세션 30초는 #79에서 다시 적용. 동시 세션 제한은 미확정 | TRYON |
| 36 | 10-26 | 착장 대상은 **코디만** | 세트 · 단품 불가 | TRYON-01/03 |

### 퍼스널 컬러

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 37 | 10-26 | **12톤** 체계 (`PersonalColor` 12개, [API.md 4장](API.md)) | | COLOR · 추천 |
| 38 | 10-26 | 결과에 확신도 포함, 화면에 표시 | | COLOR-02 |
| 39 | 10-26 | 얼굴 사진은 진단 후 삭제. ~~진단 이력 보관 안 함~~ | 이력 보관 **변경됨 → #56** (사진 미보관은 유지) | `personal_color_diagnoses` |
| 40 | 10-26 | ~~수동 선택 없음. 반드시 진단~~ | **변경됨 → #57** | USER-02/03 |
| 41 | 10-26 | 재진단 허용, 횟수 제한 없음 | | |
| 42 | 10-26 | 톤별 팔레트는 정적 테이블 | 위치 확정 → #58 (DB 시드) | `personal_color_palette` |

### 2차 Q&A

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 43 | 10-26 | `Gender` MALE · FEMALE / ~~`BodyType` SLIM · REGULAR · OVER~~ | BodyType **변경됨 → #51** | [API.md 4장](API.md) · USER-02 |
| 44 | 10-26 | ~~단계별 추천 후보 **8개**~~ | **변경됨 → #96** | RECOM-01 |
| 45 | 10-26 | 상의 · 하의 필수, ~~아우터 · 신발 · 모자 단계는 건너뛰기 가능~~ | 선택 단계 범위 **변경됨 → #97** | REC · 세트 구성 |
| 46 | 10-26 | 뒷 단계 추천은 **앞 단계에서 고른 단품 기반** | 조합 적합도. 산식은 AI 측 | RECOM-01 요청에 `selectedItems` |
| 47 | 10-26 | ~~착장 세션 = [캠] + 코디 선택 → 30초 영상 → 종료~~ | **변경됨 → #59**. 세션 30초는 #79에서 다시 적용 | TRYON |

### 10-27 ERD · API 명세 동기화

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 48 | 10-27 | **ERD 확정** — ERDCloud 17개 테이블, [erd.md](design/erd.md) 가 Git 정본 | Notion API 명세와 동기화 | DB 전체 |
| 49 | 10-27 | **점수 모델 폐기.** 사용자 취향(스타일·상황)은 enum **다중 선택**(~~`user_styles` `user_situations`~~ → #82), 의류는 enum **태깅**(~~`clothes_styles` `clothes_situations` `clothes_personal_colors`~~ → #81). 추천 산식은 AI 측 | #21 #25 변경. 사진 고르기·Jev 점수 없음. 저장 방식은 #81 #82 로 변경. **스타일 입력(enum 다중 선택)은 코디 사진 선택으로 다시 변경 → #91 #92** | USER-02 · RECOM · 온보딩 |
| 50 | 10-27 | ~~`AgeGroup` 3구간: UNDER_20 · TWENTIES · THIRTIES_PLUS~~ | #20 변경. **변경됨 → #67** | USER-02/03 |
| 51 | 10-27 | 체형 → 선호 핏 `Fit` SLIM · STANDARD · OVER. 의류 `fit` 과 공용 enum | #43 변경 | `user_information.personal_fit` |
| 52 | 10-27 | 응답: 성공 `{ "data": … }` 래핑 · 본문 없으면 204 · 오류 `{ error: {code,message,fields}, requestId }` · 시간 UTC ISO 8601 · 가격 KRW 문자열 | #5 변경 | API 전체 |
| 53 | 10-27 | ~~인증 기본안: access 30분 **단일 토큰**, 만료 후 재로그인. AUTH-06/07 은 refresh 저장소·쿠키/CSRF 정책 선행 후 도입 (보류)~~ | #3 변경. **변경됨 → #87** | AUTH · ERD |
| 54 | 10-27 | 피드백은 의류 단위 `POST /clothes/{id}/like·dislike` **1회 등록, 변경·취소 불가** | #30 등록 방식 변경 | RECOM-03/04 |
| 55 | 10-27 | 추천은 **동기**. 요청 1회 = `recommendations` 1행, 조건·적용 프로필·결과 전부 `context_snapshot` JSON (별도 결과 테이블 없음) | 과거 추천은 불변 스냅샷 | RECOM-01/02 |
| 56 | 10-27 | 퍼컬 진단 **이력 보관** (`personal_color_diagnoses`) · 상태 PENDING·PROCESSING·COMPLETED·FAILED · 실패 코드/사유 저장 | #39 일부 변경 | COLOR |
| 57 | 10-27 | COLOR-03 폐기. 퍼컬 프로필 반영은 USER-02/03 의 `personalColor` 로 — 진단 결과 또는 **직접 선택** 허용 | #40 변경 | COLOR · USER |
| 58 | 10-27 | 12톤 코드 확정: MUTE→**SOFT**, DARK→**DEEP** (`SPRING_LIGHT` 등 12개). 한글명·설명·팔레트(톤당 1~8색)는 `personal_color`·`personal_color_palette` DB 시드 | #37 코드명 · #42 위치 확정 | COLOR · 추천 |
| 59 | 10-27 | TRYON: FE ↔ Decart WebRTC 직통, BE 단기 토큰 발급 | **변경됨 → #80**. 영상 직통은 유지하고 제어 연결은 BE 프록시 | TRYON · ERD |
| 60 | 10-27 | soft delete 는 `users` · `clothes` 만. 옷장·세트·코디·피드백은 **hard delete**. 코디·세트는 JSON ID 참조라 상호 삭제 연쇄 없음 | #11 #33 변경 (코디 유지 효과는 동일) | DB 전체 |
| 61 | 10-27 | 가격 `DECIMAL(12,2)`, API 응답은 KRW **문자열** | #24 가격 타입 변경 | `clothes` |
| 62 | 10-27 | 타인 소유 리소스는 **404** (존재 비노출) · 온보딩 미완료는 **403 ONBOARDING_REQUIRED** | 구 `COMMON_ACCESS_DENIED`(403) · `USER_ONBOARDING_REQUIRED`(409) 대체 | API 전체 |
| 63 | 10-27 | USER-05 회원 탈퇴 · OUTFIT-04 코디 수정은 **보류** (명세 제외, 재논의) | #18 변경. 코디는 삭제 후 재생성. **USER-05 는 변경됨 → #89** | USER · OUTFIT |
| 64 | 10-26 | ~~SLIM · REGULAR · OVER 는 체형이 아니라 **선호 핏** `FitPreference`. 체형은 받지 않음 (키 · 몸무게로 충분)~~ | master 구 #48. 취지 유지, 값·이름 **변경됨 → #51** (`Fit` SLIM·STANDARD·OVER, 의류 fit 공용) | USER-02 · erd |
| 65 | 10-26 | Jira 유형은 `작업` 만. 라벨은 플랫폼 + `loom` + `loom-<domain>` | master 구 #49 — 번호 충돌로 이동 | create-jira 스킬 |
| 66 | 10-28 | ~~FE access token과 만료 시각은 **sessionStorage + 메모리**에 보관. 새로고침 시 USER-01로 온보딩 상태를 확인한 뒤 보호 화면 표시. 저장소 불가 시 메모리로 동작~~ | **변경됨 → #88**. #53 단일 토큰 유지. refresh 없음, 만료와 보호 API 401에서 폐기. 비밀번호와 verificationToken은 영속 저장하지 않음 | [frontend-foundation](design/frontend-foundation.md) · S15P31A104-36 |
| 67 | 10-28 | FE 스타일은 **Tailwind CSS v4** + CSS 변수 토큰, 애니메이션은 **Motion**(`motion/react`), 컴포넌트 미리보기는 개발 전용 `/dev/ui`. 디자인 기준 파일은 Figma `LooM` | CODE-STYLE 스타일 TBD 확정. Tailwind 기본 색 · 모서리 제거, 토큰 밖 값 금지. Storybook 안 씀 | [design-system](design/design-system/README.md) · CODE-STYLE · S15P31A104-37 |
| 68 | 10-28 | `AgeGroup` **4구간**: UNDER_20(10대) · EARLY_TWENTIES(20대 초반) · LATE_TWENTIES(20대 후반) · THIRTIES_PLUS(30대 이상) | #50 변경. DB 는 V2 마이그레이션으로 CHECK 교체. FE 온보딩(-43) 선택지 갱신 필요 | USER-02/03 · 추천 입력 · `user_information.age_group` |
| 69 | 10-28 | **통합은 `master` 하나, 배포는 포인터**: 모든 MR 은 `master`. `FE-main` · `BE-main` 은 배포 시 `master` 를 fast-forward 하는 브랜치 (push 하면 Jenkins 가 자기 폴더 바뀐 것만 배포) | 세 갈래 갈라짐 방지. `BE-main` 은 !10 머지 후 생성, `FE-main` 의 -37 은 `master` 로 먼저 합침. `dev-*` 폐기 | [CONTRIBUTING §4](../.gitlab/CONTRIBUTING.md) · Jenkinsfile · mr-creator |
| 73 | 10-29 | 이메일·소셜 회원가입에서 **성별·연령대 입력과 이용약관 동의 필수**. 이메일 가입은 기존 닉네임·비밀번호·이메일 인증도 유지. 성별·연령대는 가입 때 저장하고 온보딩에서 재입력하지 않음 | #19 수집 위치 변경. `AgeGroup` 4구간(#68) 유지. 약관 본문·버전·동의 이력 저장, USER-02의 가입 필드 처리 계약 TBD. 동의 필드명은 #75에서 확정 | AUTH-03 · USER-01/02 · [spec/01](spec/01-auth.md) · [spec/02](spec/02-onboarding.md) · ERD |
| 74 | 10-29 | **소셜 첫 가입은 제공자 인증 후 닉네임·성별·연령대 입력과 이용약관 동의**를 거쳐 가입 완료. 기존 소셜 회원은 가입 추가 정보 화면을 반복하지 않고 온보딩 완료 여부로 분기 | 소셜 가입을 요구사항에 포함. 제공자·인증/콜백/가입 API·계정 연결·첫 가입 후 토큰 발급 시점 TBD. #15의 가입 후 로그인 이동은 이메일 가입 기준 | AUTH · [spec/01](spec/01-auth.md) · [spec/00](spec/00-overview.md) |
| 75 | 10-29 | AUTH-03 이용약관 동의 요청 필드는 필수 Boolean `termsAgreed` | 약관 본문·버전 및 동의 이력 저장 방식은 #73에 따라 TBD | AUTH-03 · [spec/01](spec/01-auth.md) |
| 76 | 10-29 | **dev 도 진짜 Gmail 로 인증 메일을 보낸다.** 메일 대신 로그 출력은 자동 테스트(test 프로필)에만. `MAIL_USERNAME` · `MAIL_PASSWORD` 가 없으면 dev · prod 기동 실패 | #72 변경. 실제 발송을 개발 중에 확인. 팀원은 `backend/.env` 에 팀 Gmail 계정 · 앱 비밀번호 필요. 교육장 망처럼 SMTP 포트(587)가 막힌 곳에서는 발송 실패(응답은 202) | AUTH-01 · BE 설정 · [api/auth.md](api/auth.md) |

### 10-30 가상 착장 연결

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 77 | 10-30 | 착장 연결이 끊기면 자동 재연결 없이 종료 상태를 유지하고 사용자가 다시 시작할 수 있다 | 토큰 발급 방식은 #80에서 변경 | TRYON · [spec/05](spec/05-tryon.md) |
| 78 | 10-30 | Decart 클라이언트 토큰 발급 유효시간은 **30초** | **변경됨 → #80**. 직접 토큰 발급 제거 | TRYON-01 · [spec/05](spec/05-tryon.md) |
| 79 | 10-30 | Decart 착장 세션은 **최대 30초** | 제한 적용 방식은 **변경됨 → #80**. 실제 종료 및 과금은 Decart 실연동으로 확인 | TRYON-01 · #62 · [spec/05](spec/05-tryon.md) |
| 80 | 10-30 | BE WebSocket 시그널링 프록시를 사용하고 인증 완료 후 30초에 양쪽 연결을 닫는다. 영상은 WebRTC 직통 | 직접 토큰 발급 제거. BE 내부 토큰에도 30초 제한을 적용하되, 공급자 생성·과금 종료 검증 전에는 기본 차단 | TRYON-01 · #62 · [spec/05](spec/05-tryon.md) |

### 11-03 의류 스키마 (Jev 결과 적재)

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 81 | 11-03 | `clothes` 는 **크롤러 + Jev 판단 결과를 AI 서버가 직접 저장**. BE 는 읽기만. Jev 판단(fit · season · style · situation · pattern · silhouette · material_texture · material_composition · thickness_sheerness_stretch)은 **필드별 JSONB** `{choice, confidence, probabilities}`, situation 은 상황별 0~1 점수. 태깅 테이블 `clothes_styles` · `clothes_situations` · `clothes_personal_colors` 폐기, 퍼컬 매칭은 `signature_color`(colorHex) 로 AI 가 계산. `sub_category` · `color` 제거. 추가: `product_id`(크롤러 productId, UNIQUE(seller, product_id)) · `seller` · `brand_name` · `gender`(MALE·FEMALE·UNISEX) · `review_count` · `review_score`. `main_category` 에 OUTER 추가 | #49 의류 enum 태깅 변경. `clothesGender` 열린 질문 종결. BE 임포터 없음 — AI `db.py` 가 JSONB 읽도록 AI 쪽에서 수정·배포. Migration V5 | `clothes` · RECOM · [erd.md](design/erd.md) · S15P31A104-35 |

### 11-03 사용자 취향 저장 (JSONB)

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 82 | 11-03 | 사용자 선호 스타일은 `user_information.style` **JSONB 배열** `["CASUAL_DAILY", "STREET_HIPHOP"]` 로 저장. `user_styles` · `user_situations` 테이블 폐기 (상황은 온보딩 · 마이페이지에서 받지 않음). 온보딩 전 NULL. 같은 V7 에서 V5 가 남긴 `clothes` 의 `fit` · `season` CHECK 제거 (ALTER TYPE 이 CHECK 를 재파싱해 유지했던 버그 — Jev JSON INSERT 전부 실패) | **스타일 값 형식은 #92 로 변경 (배열 → 10키 벡터 객체).** #49 저장 방식 변경. API 계약(USER-01/02/03 의 `styles[]`) 은 그대로, `situations[]` 응답은 FE 호환용 항상 `[]`. 데이터 이관 없음. Migration V7 | `user_information` · `clothes` · USER · RECOM 입력 · [erd.md](design/erd.md) · S15P31A104-89 |

### 11-04 소셜 로그인 · refresh token

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 83 | 11-04 | 소셜 제공자는 **카카오 · 구글 · 네이버**. 제공자가 **FE 콜백** `/oauth/callback/{provider}` 로 code 를 주면 FE 가 AUTH-08 로 넘기고, **BE 가 code 를 교환**한다. state 는 FE 가 만들고 검증(네이버는 BE 로도 전달). client secret 은 BE 환경변수만 | BE 콜백 방식은 토큰을 URL · 쿠키로 다시 넘겨야 해서 제외. access 를 응답 body 로 주는 현행 구조를 유지 | AUTH-08 · FE 콜백 · [api/auth-social.md](api/auth-social.md) · S15P31A104-91~94 |
| 84 | 11-04 | 소셜 회원은 `users.provider`(`AuthProvider` EMAIL · KAKAO · GOOGLE · NAVER) + `provider_user_id` UNIQUE 로 식별. 이메일은 **제공자가 인증한 값 필수**. **계정 연결 없음**: 같은 이메일이 다른 방식으로 가입돼 있으면 `409 EMAIL_ALREADY_EXISTS` | 회원 1명 = 가입 방식 1개라 별도 연결 테이블 없음. 소셜 회원 `password_hash` NULL | `users` · AUTH-08/09 · ERD |
| 85 | 11-04 | 소셜 첫 가입: AUTH-08 이 **signupToken**(랜덤 32바이트, **Redis** 에 SHA-256 키, **TTL 10분 · 1회용**)을 주고, AUTH-09 가 닉네임 · 성별 · 연령대 · `termsAgreed` 로 가입 후 **바로 로그인**(토큰 발급). 제공자 닉네임은 `suggestedUsername` 기본값으로만 (네이버는 받지 않음) | #74 의 API · 첫 가입 후 토큰 발급 시점 TBD 확정. 저장소는 #87 의 Redis 를 같이 쓴다. 이메일 가입 #15 와 달리 자동 로그인 | AUTH-08/09 · [spec/01](spec/01-auth.md) · S15P31A104-93 · 95 |
| 86 | 11-04 | 소셜 회원은 비밀번호 기능이 없다: AUTH-04 `401`, AUTH-01(PASSWORD_RESET) · AUTH-05 · USER-04 `409 SOCIAL_ACCOUNT`. FE 는 USER-01 의 `provider` 로 마이페이지 비밀번호 변경 메뉴를 숨긴다 | 비밀번호 찾기는 로그인 전이라 숨길 수 없어 BE 가 막는다. 숨김과 별개로 BE 도 거부 (직접 호출 대비) | AUTH-01/04/05 · USER-01/04 · S15P31A104-93 · 95 |
| 87 | 11-04 | **refresh token 도입**: access JWT 30분(body) + refresh 불투명 32바이트 **14일**(쿠키 `loom_refresh; HttpOnly; Secure; SameSite=Strict; Path=/api/auth`). 재발급마다 회전(슬라이딩), 로그인 1회 = `family_id`. 회전 10초 후 재사용은 탈취로 보고 family 폐기. 저장소는 **Redis** (SHA-256 키, TTL 로 자동 만료 — 정리 배치 없음). AUTH-05 · USER-04 성공 시 그 사용자 refresh 전부 폐기. CSRF 는 SameSite + `X-Loom-Client: web` 헤더. 운영 FE `loom.ai.kr` ↔ API `api.loom.ai.kr` 교차 출처(같은 사이트)라 AUTH-06 · 07 만 CORS credentials | #53 변경. 사용 중 30분 로그아웃 · 탭 닫으면 로그아웃 해소. **Redis 신규 도입** (로컬 · 테스트 compose, 운영 배포는 인프라). Redis 데이터가 날아가면 전원 재로그인 → 영속(AOF) 권장. 도입안 [plans/auth-refresh.md](plans/auth-refresh.md). access 블랙리스트 없음 (최대 30분 유효) | AUTH-04~09 · USER-04 · SecurityConfig · ERD · [api/auth-session.md](api/auth-session.md) · S15P31A104-96 · 97 |
| 88 | 11-04 | FE access token 은 **지금처럼 sessionStorage + 메모리**에 보관. sessionStorage 에 없거나 만료면(새 탭 · 브라우저 재시작) AUTH-06 으로 복원, 보호 API 401 이면 1회 재발급 후 재시도, 만료 60초 전 선제 재발급. 재발급은 single-flight(탭 안 Promise 공유, 탭 사이 `navigator.locks`). AUTH-07 은 인증 없이 쿠키 기준, 항상 204 | #66 변경. 보관 위치는 그대로, 만료 · 401 때 폐기 대신 재발급. 메모리 전용 · 쿠키 전용은 FE 수정이 커서 제외 | FE session · client · AuthProvider · [frontend-foundation](design/frontend-foundation.md) · S15P31A104-98 |
| 89 | 11-06 | **USER-05 회원 탈퇴 도입** (`DELETE /api/users`). `users` 행은 soft delete 로 남기고 이메일 · 닉네임 · 소셜 회원번호 · 비밀번호를 덮어쓴다. 회원 소유 데이터(`user_information` · 진단 · 추천 · 피드백 · 옷장 · 코디)와 `email_verifications` 는 삭제한다. 같은 이메일 · 소셜 계정으로 재가입 가능 | #63 변경. 개인정보처리방침의 파기 · 탈퇴 안내와 맞추고 소셜 검수에 대비. 재가입은 새 회원 | USER · AUTH |
| 90 | 11-06 | **로그인 유지는 사용자가 고른다.** AUTH-04 · 08 · 09 의 `rememberMe` 가 true 면 refresh 쿠키 14일, 없거나 false 면 `Max-Age` 없는 세션 쿠키 (브라우저 종료 시 로그아웃). 기본은 체크 해제. 선택값은 Redis 에 두고 재발급 때 이어받는다 | 공용 PC 에서 다음 사람이 그대로 들어가는 것을 막는다. #87 의 무조건 14일을 변경 | AUTH |

### 11-06 온보딩 코디 사진 · 취향 벡터

| # | 날짜 | 결정 | 비고 | 영향 |
|---|---|---|---|---|
| 91 | 11-06 | **온보딩 ② 취향은 코디 사진 고르기.** `onboarding_looks`(V9, 남녀 각 20장 안팎의 고정 데이터) 중 **내 성별과 같은 활성 사진을 3장 이상** 고른다. 고른 사진 id 는 `user_information.onboarding_look_ids` 에 저장(온보딩 시점 원본 기록). 사진 목록은 새 API 로 내려주되 Jev 판단값(`style` · `style_scores`)은 내려주지 않는다 | #49 "enum 다중 선택 · id 저장 안 함" 변경. 사진 출처는 GCS `a104-loom/codi/`. S15P31A104-109 의 "BE · DB 변경 없음" 문구 갱신 필요 | USER-02 · 사진 목록 API(신규) · 온보딩 FE · [erd.md](design/erd.md) · S15P31A104-113 |
| 92 | 11-06 | **`Style` enum 삭제.** 스타일 체계는 Jev 의 **10키** `CASUAL_BASIC` `MINIMAL_MODERN` `CLASSIC_FORMAL` `STREET_HIPHOP` `AMEKAJI_WORKWEAR` `GORPCORE_OUTDOOR` `SPORTY_ATHLEISURE` `PREPPY_COLLEGIATE` `ROMANTIC_FEMININE` `OTHER` 로 통일. **OTHER 는 뺄 수 없다** (`clothes` 1만 건 이상이 OTHER 확률을 가짐) → 10차원 그대로 쓴다. `user_information.style` 은 **JSONB 객체** `{"MINIMAL_MODERN": 0.25, ..., "OTHER": 0.0}` (키 10개 · 합 1) 이고, 고른 사진들의 `style.probabilities` **평균**이다. BE 는 계산한 결과가 **10키 · 합 1** 인지 단위 테스트로 확인한다. 벡터를 받는 곳은 AI `/recommend` 의 user 절뿐이며 그 검증은 AI 쪽 문서에 둔다 | #20 #82 변경. 평균이라 따로 정규화하지 않음. 코디 사진은 OTHER 가 거의 0 이라 OTHER 비중이 큰 옷은 스타일 점수가 구조적으로 낮을 수 있음 → 추천 검증 때 확인. Migration V10 은 COMMENT 갱신만 (JSONB 컬럼 그대로) | `Enums.Style` · USER-01/02/03 · `RecommendProfile` · AI `/recommend` user 절 · FE `Style` 타입 · [erd.md](design/erd.md) |
| 93 | 11-06 | **추천은 `user_information.style` 벡터 기반.** 스타일 점수 = Σ 취향[k] × 옷확률[k] (10키 전체). **피드백 보정은 BE 가 직접 계산해 저장한다**: 👍(RECOM-03)를 등록할 때마다 같은 트랜잭션에서 **처음부터 다시 계산**한다. 합계[k] = Σ 고른 사진 확률[k] + 좋아요 무게 × Σ 좋아요 옷 `clothes.style.probabilities`[k] 를 합 1 로 **재정규화**해 `user_information.style` 을 갱신한다. **좋아요 무게 `loom.recommend.like-weight` 기본 0.5**(사진 한 장 = 1). **👎(RECOM-04)는 취향에 넣지 않는다** — 싫어요는 "이 옷이 별로" 이지 "이 스타일이 싫다" 가 아니므로 그 옷만 AI 가 ×0.5 로 낮춘다. USER-03 으로 사진을 다시 고를 때도 기존 좋아요를 포함해 같은 식으로 계산한다. 고른 사진이 없는 사용자는 벡터를 바꾸지 않는다. AI 는 계산에 관여하지 않고 `/recommend` 에서 BE 가 넘긴 벡터로 점수만 낸다. `onboarding_look_ids` 는 마지막으로 고른 사진이며 보정이 바꾸지 않는다 | 추천 산식 전체는 AI 프로토타입 문서 기준. 프로토타입은 음수를 0 으로 자르기만 하고 재정규화하지 않으므로 이 결정에 맞춰 한 줄 고친다. 피드백 반영 시점은 "다시 추천받기". **11-09 (-128)**: 매번 누적 더하기 대신 재계산으로 변경 — 사진을 다시 골라도 피드백이 사라지지 않고, 무게를 바꾸면 다음 좋아요부터 전체에 반영된다. **싫어요 제외** — 싫어요를 빼는 식으로 넣으면 사진 3장 사용자가 같은 스타일 옷에 싫어요 3번(무게 0.5)만으로 그 스타일이 0 이 되고, 무게를 낮춰도 결국 0 이 되어 되돌릴 수 없다. 좋아요만 더하므로 사진으로 고른 스타일은 0 이 되지 않는다. 그 스타일을 계속 싫어하는 사용자가 많다는 데이터가 나오면 그때 하한을 둔 감점을 검토한다. 무게는 근거 없는 시작값이며 좋아요 비율 · 한 스타일 90% 초과 사용자 비율을 보고 조정한다. AI 의 likes ×1.1 · dislikes ×0.5 는 그대로 | REC · RECOM-03/04 (BE) · AI `/recommend` · `recommendation_feedback` |
| 94 | 11-06 | **마이페이지 취향 수정은 "사진 다시 고르기"**. USER-03 의 `styles` 는 폐기하고 `lookIds` 로 대체 (USER-02 와 같은 규칙). **기존 온보딩 완료자 2명(RDS 8명 중, 테스트 계정으로 추정)은 마이그레이션이 아니라 RDS 에서 직접** `style` 과 `onboarding_completed_at` 을 NULL 로 초기화해 재온보딩시킨다. **새 코드 배포 후** 실행하고, 새 코드는 배열 형식 `style` 을 NULL 로 간주한다 | 배열 → 벡터 변환 불가라 균등 벡터 대신 초기화. 이전 `style` 값은 복구되지 않음 | USER-03 · 마이페이지 FE · 운영 RDS |
| 95 | 11-09 | **착장 사용량 상한.** 사용자별 동시 1세션 · 서비스 전체 동시 5세션 · 하루(KST) 횟수 상한(**당분간 해제**: 기본 `0` = 제한 없음, 횟수는 계속 센다). 하루 횟수는 Decart 키 발급에 성공한 것만 센다. 넘으면 WS 를 `4409 TRYON_ALREADY_ACTIVE` · `4429 TRYON_DAILY_LIMIT` · `4503 TRYON_BUSY` 로 닫고, Redis 장애면 `1011` 로 막는다 (fail-closed) | #80 의 30초 제한만으로는 반복 · 다중 탭 사용을 막지 못해 기본 차단 해제 전 추가. 상한값은 `TRYON_DAILY_LIMIT` · `TRYON_MAX_CONCURRENT` 로 조정. 전체 동시 수는 BE 단일 인스턴스 전제의 메모리 카운터 | TRYON-01 · [api/tryon.md](api/tryon.md) · S15P31A104-130 · 131 |
| 96 | 11-09 | **추천 후보는 AI 가 40개를 돌려준다.** FE 는 점수 상위 8개를 먼저 보여주고, "다른 추천 보기" 는 API 를 다시 부르지 않고 받아 둔 40개 중 이미 본 카드를 뺀 나머지에서 8개를 무작위로 보여준다 | #44(8개) 변경. 종류·브랜드 상한 같은 다양성 규칙이 의미를 가지려면 후보가 더 필요하다. "다른 추천 보기" 가 `recommendations` 행을 늘리지 않는다 (#29 의 재요청 섞기 대체) **단벌 추천은 예외**(S15P31A104-157): 점수순 8개씩 무한 스크롤, "다른 추천 보기" 는 재호출 — 👍/👎 가 바로 반영되게 | RECOM-01 · AI `/recommend` · 단계별 추천 FE · [spec/03](spec/03-recommend.md) · S15P31A104-139 · S15P31A104-144 |
| 97 | 11-09 | **단계별 추천 순서는 사용자가 정한다.** 상의 · 하의는 필수, 아우터는 선택이며 신발 · 모자 추천 단계는 제외한다. 상황 · 시즌 · 예산은 홈에서만 입력하고 추천으로 전달한다. 내비게이션에서 추천에 직접 진입하거나 전달된 조건이 없으면 모두 비선택 상태로 시작한다 | #26 · #27 · #45 변경. 이전 단계 선택을 다음 추천 요청에 전달한다 (#46) | REC · [spec/03](spec/03-recommend.md) · S15P31A104-134 · 135 |
| 98 | 11-09 | **계절은 점수로 반영한다.** 요청 계절의 옷 확률을 점수에 넣고(S15P31A104-140), 하드 필터는 **따뜻한 계절의 두꺼운 아우터**(겨울 확률 0.5 초과)만 건다. 따뜻한 계절 = 요청 계절이 있으면 `SUMMER` 일 때만, 없으면 오늘(KST)이 5~9월. 요청 계절과 의류 `season.choice` 가 다르면 제외하던 필터는 -140(rec-v0.4)에서 제거했고, 점수는 `(기본 + 0.25 × 계절 확률) ÷ 1.25` 로 섞는다 | PoC 방식. 현재 choice 필터는 아우터가 SPRING_AUTUMN · WINTER 뿐이라 `SUMMER` 를 요청하면 아우터가 전부 사라진다 (RDS 760건 중 0건 통과) | AI `/recommend` · S15P31A104-139 · S15P31A104-140 |
| 99 | 11-09 | **요청 상황의 적합도가 0.5 미만이면 제외한다.** 점수가 없는 옷은 통과, 요청 `situation` 이 없으면 필터 없음. 조건을 완화하지 않으므로(-20) 결과가 40개 미만이거나 비어도 정상 | PoC 하드 필터 #7. 실 RDS(남성+공용 4,936건) 통과 수: DAILY 4,617 · TRAVEL 2,387 · WORK 1,188 · EXERCISE 457 · DATE 346 · FORMAL 90 → DATE · FORMAL 은 한 카테고리에서 40개를 못 채울 수 있다 | AI `/recommend` · S15P31A104-139 |
| 100 | 11-09 | **코디 · 세트 필수 슬롯 없음.** `top` · `bottom` 필수(#32)를 폐기하고 슬롯 **1개 이상**이면 생성한다 (슬롯당 1개 · 키 5종은 유지). 상의만으로 착장을 시도하려면 하의가 강제돼 불가능했음 | #32 변경. BE `ClosetService.requireSlots` 한 곳(세트 · 코디 공용). FE 코디 만들기 · 옷장 코디 패널은 S15P31A104-150 | OUTFIT-01 · CLOSET-03 · S15P31A104-149 |
| 101 | 11-10 | **단계별 세트 추천은 고르기만 한다.** 단계 후보 카드에 👍/👎 · 이 단품만 담기 · 구매 링크를 두지 않는다. 카드를 누르면 고른 상태가 되어 오른쪽 "엮는 중인 세트" 패널에 들어가고, [이 ○○로 다음 →] 으로 확정해야 다음 단계를 요청한다. 완성 화면은 [옷장에 세트로 담기](CLOSET-03) 하나이고, 담으면(이미 담은 세트 409 포함) 버튼을 잠그고 아래에 [옷장으로 이동하기] 를 보여준다. 완성 화면에서 코디(OUTFIT-01)를 만들거나 입어보기로 바로 가지 않는다. 추천 기준 칩은 RECOM-01 응답 `context.profile` 스냅샷을 쓴다 | Figma 06 · 06-0 시안. 세트를 엮는 중에 단품 담기 · 구매가 섞이면 흐름이 끊긴다. **피드백(#54 · #93)은 단벌 추천에서만 받는다** — 단계별에서 👍 로 취향 벡터를 보정하던 경로가 없어지므로 좋아요 수 추이를 보고 완성 화면 피드백을 다시 검토한다 | REC · RECOM-03/04 · CLOSET-02/03 · [spec/03](spec/03-recommend.md) · S15P31A104-155 |
| 102 | 11-10 | **"다른 추천 보기"가 체감되게 AI 가 40개를 매번 다시 뽑는다.** 필터 후보가 40개를 넘으면 점수순 상위 120(`POOL_N`) 안에서 점수 가중 무작위 비복원 추출로 40개를 고른다. 가중치 = `exp(score / 0.2)`(`TEMPERATURE`), 반환 정렬은 점수 내림차순 그대로. 후보 ≤ 40 이면 전부 반환 — 그때만 결정적. 좋아요·싫어요·취향 벡터는 샘플링 전 점수에 이미 들어 있어 별도 처리 없음 | #29 섞기를 구현으로 확정, -21 의 "결정적" 완화. 재호출(S15P31A104-157)이 피드백 없이는 같은 40개를 돌려줘 버튼이 "반응 없음"으로 보였다. 120 · 0.2 는 근거 없는 시작값 — 상수로 조정 | AI `/recommend` · [api/rec.md](api/rec.md) · S15P31A104-159 |
| 103 | 11-10 | **신발 · 모자는 제공하지 않는다.** 코디 · 세트 슬롯은 `top` · `bottom` · `outer` 3개이고, `shoes` · `hat` 키와 `Category` 의 `SHOES` · `HAT` 은 폐기한다. 착장 이미지도 상의 → 하의 → 아우터 순서 3벌까지만 합성한다 | #100 의 키 5종 유지를 변경. 의류 DB 에 신발 · 모자 행이 없고 착장 프롬프트(S15P31A104-163)도 3벌만 다룬다. 구현: BE S15P31A104-160 · FE S15P31A104-162 | BE `ClosetService.SLOTS` · `Enums.Category` · CLOSET · OUTFIT · 착장 |
| 104 | 11-17 | **착장 세션 1회 최대 60초.** BE 는 인증 완료 60초 후 양쪽 WS 를 닫고, Decart 단기 키는 `maxSessionDuration=60` 을 요청·검증한다. 토큰 TTL 30초(접속 시작 창)와 동시 1세션 잠금 TTL 70초는 그대로 둔다 | #79 · #80 의 30초 변경. 30초는 입어보고 코디를 바꿔 볼 시간이 모자랐다. Decart 문서상 최소 10초 · 상한 없음. 실제 과금 종료는 30초와 같이 미검증, 하루 횟수 상한 0 이라 세션당 크레딧 2배 | TRYON-01 · [api/tryon.md](api/tryon.md) · S15P31A104-187 |
| 105 | 11-19 | **착장 세션 1회 최대 120초.** BE 는 인증 완료 120초 후 양쪽 WS 를 닫고, Decart 단기 키는 `maxSessionDuration=120` 을 요청·검증한다. 동시 1세션 잠금 TTL 은 130초로 늘리고, 토큰 TTL 30초(접속 시작 창)는 그대로 둔다 | #104 의 60초 변경. 세션 시간은 Ansible 변수가 아니라 코드 상수다. 실제 과금 종료는 여전히 미검증이고 하루 횟수 상한 0 이라 세션당 크레딧이 60초 대비 2배 | TRYON-01 · [api/tryon.md](api/tryon.md) |
| 106 | 11-20 | **따뜻한 계절이 아니면 반팔 · 민소매 상의와 반바지를 후보에서 제외하고, 사진 종류가 `main_category` 와 다른 옷(`dress` · `accessory` 포함)은 계절과 무관하게 제외한다.** 판정은 `clothes.visual_attrs` 와 이름 키워드. 판정이 없으면 통과, 운동 상황 예외 없음 | 계절을 점수로만 반영하면(#98) 겨울에도 반팔 · 반바지가 상위 40개에 남았다. 따뜻한 계절 기준은 #98 그대로 | AI `/recommend` · [api/rec.md](api/rec.md) · S15P31A104-141 |

## 추후 (범위 밖, 나중에 다시 논의)

| 항목 | 출처 |
|---|---|
| 팀 구성 · 도메인 담당자 | A5 |
| 무신사 외 쇼핑몰 크롤링 | A3 |
| 옷장에 이미 있는 단품의 추천 노출 여부 | D26 |
| 옷장 단품 직접 등록 (내 옷 업로드) | E29 |
| 옷장 화면에서 코디 배치 (탭 vs 별도) | E31 |
| 착장 결과 저장 · 공유 | F37 |
| CI/CD · 포매터 · 테스트 게이트 | H46 |
| 데모 시나리오 · 시드 데이터 | H47 |
| 온보딩 사진 고르기 세부 (N장 중 M장 · 산식 · 사진 출처 · 태깅) — **구현 때 결정** | 2차 Q2 |
| ~~Jev 정체 · 의류 점수 컬럼 목록~~ → #81 | 2차 Q3 |

## 아직 안 정한 것

| 항목 | 막히는 것 |
|---|---|
| 비동기 진단 인프라 — 임시 사진 저장 위치 · 큐 · 유실 복구 · 타임아웃 | COLOR-01/02 구현 |
| 이용약관 본문·링크·버전, 소셜 가입 동의 필드 구조와 이력 저장 방식 | 이메일·소셜 가입 (#73·#74) |
| ~~소셜 제공자 지원 범위, 인증·콜백·가입 완료 API, 계정 연결 정책과 첫 가입 후 토큰 발급 시점~~ → #83~#86 | 소셜 로그인·가입 (#74) |
| 운영 Redis 방식 (EC2 컨테이너 vs ElastiCache · 영속 설정) · ~~"로그인 상태 유지" 선택 여부~~ → #90 · USER-04 후 현재 기기 유지 여부 (기본안: 전부 폐기 후 재로그인) | AUTH-06 · USER-04 · 배포 (#87) |
| ID 생성 전략(BIGINT 여부) · FK ON DELETE · updated_at 자동 갱신 정책 | Migration |
