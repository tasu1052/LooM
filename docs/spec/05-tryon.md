# 05. 실시간 착장

API: TRYON-01 ~ TRYON-04 · 상세 명세 `api/tryon.md` · 에픽 S15P31A104-7 · 결정 [#34~#36](../DECISIONS.md)

## 확정 (#34 #35 #36)

- 모델: 데카르트 **Lucy VTON**
- 입력: 사용자 **웹캠 실시간**. 사진 업로드 아님 → PC 우선인 이유 (#8)
- 출력: **WebRTC 실시간 영상**
- 사용자가 [캠] + 코디 선택 → **30초 영상** → 종료. 다시 누르면 새 세션 (#47). 동시 세션 사용자당 1개
- 대상: **코디만**

## 안 정해진 것 (설계 전 필수) **TBD**

| 질문 | 왜 중요 |
|---|---|
| Lucy VTON 호출 형태 — REST+스트림? 자체 WebRTC 엔드포인트? SDK? | 시그널링 서버를 우리가 만드는지 결정 |
| 영상 경로 — FE ↔ Lucy 직결 vs FE ↔ FastAPI ↔ Lucy | 직결이면 키 노출 문제, 경유면 FastAPI 가 미디어 서버 역할 |
| 의상 전달 — 코디 단품 이미지 URL N장? 합성된 1장? 카테고리별 슬롯? | TRYON-01 요청 스키마 |
| 동시 세션 1개 — 사용자당(초안)? 모델 서버 1대면 서비스 전체 제한도 필요할 수 있음 | `409 TRYON_SESSION_ACTIVE` 범위 |
| 프레임 지연 허용치, 해상도 | FE UX · 과금 |

→ Lucy VTON 문서 확보 후 이 절을 지우고 [DECISIONS](../DECISIONS.md) 에 번호로 올린다. 그 전까지 초안: **FE ↔ FastAPI ↔ Lucy**, 시그널링은 FastAPI.

## 세션 모델 (초안)

```
코디 상세 → [입어보기] → TRYON-01 (outfitId) → 세션 생성 + 시그널링 정보 (ICE/SDP 또는 Lucy 세션 URL)
→ FE 웹캠 권한 → WebRTC 연결 → TryonStatus CONNECTING → STREAMING
→ 30초 → 자동 ENDED  (또는 사용자 [종료] TRYON-04)
→ [다른 코디] 선택 → 새 세션 TRYON-01 (#47). TRYON-03 은 30초 안에 코디 교체할 때만 — 필요 없으면 명세에서 제거 **TBD**
→ TRYON-02 는 상태 폴링/복구용
```

- 활성 세션 있으면 TRYON-01 은 `409 TRYON_SESSION_ACTIVE`. ENDED/FAILED 후 재생성
- 웹캠 영상은 저장하지 않는다. 결과 저장 · 공유는 추후 (F37)
- 웹캠 권한 거부 · 미지원 브라우저 → 안내 화면

## 화면

좌: 착장 영상(웹캠 → 합성), 우: 내 코디 목록 → 선택 시 TRYON-03. 남은 시간 표시. 연결 중 · 실패 · 재시도 상태.
