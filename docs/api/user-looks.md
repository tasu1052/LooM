# USER 온보딩 코디 사진 목록

색인 · 도메인 공통 규칙은 [user.md](user.md).

## USER-06 온보딩 코디 사진 목록 조회

Method: `GET`
URI: `/api/users/onboarding/looks`
Progress: `진행 중`
인증: `필요`
사용 화면: `온보딩 ② 취향 사진 고르기` · `마이페이지 취향 다시 고르기`

사용자가 고를 코디 사진 목록을 돌려준다 (#91). 고른 id 는 [USER-02](user-onboarding.md) · [USER-03](user-profile.md) 의 `lookIds` 로 보낸다.

### Request

#### Header

```http
Authorization: Bearer {accessToken}
```

#### Path Variable

해당 없음.

#### Query Parameter

해당 없음. 성별은 가입 값으로 서버가 정한다 (#73).

#### Body

해당 없음.

### 처리 기준

- 사용자는 토큰에서 결정. 읽기 전용
- `onboarding_looks` 에서 **내 성별과 같고** `is_active = true`, `deleted_at IS NULL` 인 사진만, `sort_order` 오름차순(같으면 `onboarding_look_id` 오름차순). 성별당 20장 안팎의 고정 데이터라 페이지네이션 없이 전부 돌려준다 ([API.md 1.5](../API.md) 의 예외)
- `style` · `style_scores`(Jev 판단값)와 `original_image_url` 은 **내려주지 않는다** — 화면에 필요 없고 취향 계산은 서버가 한다 (#91)
- 온보딩 전 · 후 모두 호출 가능 (`403` 아님). 마이페이지에서 다시 고를 때도 같은 목록
- 가입 성별을 알 수 없으면 `[]`. 조건에 맞는 사진이 없어도 `200` 빈 배열

### Response

#### 200 OK

```json
{
  "data": [
    { "lookId": 3, "imageUrl": "https://storage.googleapis.com/a104-loom/codi/male/atm.jpg" },
    { "lookId": 17, "imageUrl": "https://storage.googleapis.com/a104-loom/codi/male/bsh.jpg" }
  ]
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `lookId` | Integer | `onboarding_looks.onboarding_look_id`. USER-02/03 `lookIds` 에 그대로 사용 |
| `imageUrl` | String | 화면용 JPEG(1024x1536). `image_url` 컬럼 값 |

### Exception

| HTTP | Code | 조건 |
|---|---|---|
| `401` | `UNAUTHORIZED` | 토큰 없음 · 만료 · 탈퇴 회원 |

### 프론트 처리

```text
온보딩 ② 진입 → GET → 그리드 표시, 3장 이상 선택해야 [다음]
빈 배열 · 오류 → "사진을 불러오지 못했어요" + 재시도 버튼
```

### Backend 메모

```text
Transaction 범위: 읽기 전용
멱등성 / 재전송 제한: 멱등
외부 API: 없음 (이미지는 GCS 공개 URL 을 그대로 반환)
Index: idx_onboarding_looks_gender_active (gender) WHERE deleted_at IS NULL AND is_active (V9)
```

### 테스트 체크리스트

- [ ] 정상 요청 (성별 필터 · 비활성/삭제 제외 · 정렬)
- [ ] 인증 실패 (인증 필요 API 만)
- [x] 남의 리소스 접근 — 해당 없음 (본인 고정)
- [x] 잘못된 입력값 — 해당 없음
- [ ] 데이터 없음 (빈 배열)
- [x] 동일 요청 재전송 (멱등)
- [x] 외부 API 실패 — 해당 없음
- [ ] 응답에 `style` · `style_scores` 가 없음
- [ ] Swagger 와 문서 일치
