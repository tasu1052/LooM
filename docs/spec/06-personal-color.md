# 06. 퍼스널 컬러

API: COLOR-01 ~ COLOR-02 (저장은 USER-02/03) · 상세 명세 `api/color.md` · 에픽 S15P31A104-8 · 결정 [#37 #38 #41 #56~#58](../DECISIONS.md)

## 어디서

- **온보딩 ③ 단계** (#23) — 진단 또는 **직접 선택** (#57)
- 마이페이지 [재진단] (#41). 횟수 제한 없음

## 흐름

```
촬영 가이드 (정면 · 자연광 · 민낯 권장) → 웹캠 촬영 또는 사진 업로드 (TBD) → COLOR-01 → 202 + diagnosisId
→ COLOR-02 폴링 (2초 초안) → COMPLETED → 결과: 톤 · 확신도 · 팔레트 → 사용자가 확인
                              → FAILED → failureReason 표시 → 재촬영
→ 저장: 온보딩이면 USER-02 의 personalColor, 마이페이지면 USER-03 (#57 — COLOR API 는 저장 안 함)
```

- `DiagnosisStatus`: PENDING → PROCESSING → COMPLETED | FAILED (#56)
- COMPLETED 여도 **프로필 자동 반영 없음** — 사용자가 확인 후 USER-02/03 으로 저장
- 실패 코드: FACE_NOT_FOUND · MULTIPLE_FACES 등 (`failure_code`), 사용자 표시용 `failure_reason`
- 입력 수단 **TBD**: 웹캠 캡처 vs 파일 업로드 vs 둘 다 (초안: 웹캠 캡처 우선). 포맷 · 최대 용량 · 얼굴 1명 조건 **TBD**
- 사진은 **진단 후 삭제** (#39). 진단 **이력은 `personal_color_diagnoses` 행으로 보관** (#56) — model_version · confidence · 실패 사유 포함

## 결과 (#37 #38 #58)

- `PersonalColor` **12톤** — SOFT · DEEP 명명 ([API.md 4장](../API.md), #58)
- `confidence` 0~1 (DECIMAL(5,4)) 화면에 % 표시. 낮을 때 UX (재촬영 권유 임계값) **TBD**
- 한글명 · 설명 · 팔레트(톤당 메인색 1~8, hex)는 **DB 시드** — `personal_color` · `personal_color_palette` (#58). API 가 팔레트 포함해 응답

## AI 측

Jira S15P31A104-23 ~ 27 (데이터셋 · 학습 · 평가 · 기존 모델 비교), 담당 김태수. FastAPI 엔드포인트 계약은 `api/color.md` 에 BE ↔ AI 절로 적는다.
비동기 인프라(임시 사진 저장 · 큐 · 유실 복구 · 타임아웃)는 [DECISIONS "아직 안 정한 것"](../DECISIONS.md).
