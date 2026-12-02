<div>

# LooM

> **Your taste, woven together.**
취향을 엮어, 하나의 스타일로.

**온보딩 정보 기반 의상 추천 + AI 실시간 가상 착장 서비스**

https://loom.ai.kr

🖼️ 발표 자료 : <a href="https://docs.google.com/presentation/d/1DG0gygxJItcXre1KVpFcCgpb2FnNm7hO/edit?usp=sharing&ouid=102716335914935016360&rtpof=true&sd=true">PPT</a> / <a href="https://drive.google.com/file/d/1yJEOq9u8sgTQAHkMOzFuRT__NOKv22IJ/view?usp=sharing">PDF</a> | 📹 영상 포트폴리오 : <a href="https://drive.google.com/file/d/1o5GE9O8DpdHvwDI_-SLr6vCBzYycg-kd/view?usp=sharing">MP4</a> | 📹 시연 영상 : <a href="https://drive.google.com/file/d/12bXhkzp0xK6RQt93jdTWP_sKk440wDLS/view?usp=sharing">MP4</a>
</div>

## 목차

1. [👥 팀원](#팀원)
2. [🧵 서비스 소개](#서비스-소개)
3. [🎯 주요 기능](#주요-기능)
4. [🛠️ 기술 스택](#기술-스택)
5. [🏗️ 시스템 아키텍처](#시스템-아키텍처)
6. [📁 폴더 구조](#폴더-구조)
7. [🚀 로컬 실행](#로컬-실행)
8. [📚 문서](#문서)

<a id="팀원"></a>

## 👥 팀원

| 이름 | 김태수 👑 | 이영주 | 김상현 | 송민우 | 김인송 | 채원찬 |
|---|---|---|---|---|---|---|
| 역할 | AI · Frontend | Backend | Infra | Full Stack | Full Stack | Full Stack |

<a id="서비스-소개"></a>

## 🧵 서비스 소개

스타일 사진 몇 장과 체형, 얼굴 사진만으로 내 **취향**과 **퍼스널 컬러**를 읽고,


**추천**부터 **옷장 · 코디 · 실시간 착장**까지 하나의 흐름으로 이어지는 **AI 퍼스널 스타일리스트** 서비스입니다.

<!-- ![랜딩](exec/images/사진1.png)
![랜딩](exec/images/사진13.png) -->
<div align="center">
    <img src="exec/images/사진1.png" alt="기본 정보" width="70%">
    <img src="exec/images/사진13.png" alt="기본 정보" width="70%">

| 01 취향 수집 | 02 AI 추천 | 03 옷장 · 코디 | 04 실시간 착장 |
|---|---|---|---|
| 스타일 · 체형 · 퍼스널 컬러 | 단벌, 또는 한 세트 | 담은 옷으로 바로 조합 | 카메라로 입어보기 |

</div>


<a id="주요-기능"></a>

<br>

## 🎯 주요 기능

### 1. 온보딩 / 퍼스널 컬러 진단

키 · 몸무게 · 선호 핏을 입력하고 마음에 드는 코디를 3장 이상 고르면 취향이 됩니다.

웹캠으로 얼굴을 찍으면 AI가 12톤 중 어울리는 퍼스널 컬러를 진단합니다.

<table>
  <tr>
    <th width="50%">기본 정보 (키 · 몸무게 · 선호 핏)</th>
    <th width="50%">취향 선택</th>
  </tr>
  <tr>
    <td><img src="exec/images/사진23-wide.png" alt="기본 정보" width="100%"></td>
    <td><img src="exec/images/사진7.png" alt="취향 선택" width="100%"></td>
  </tr>
</table>

<table>
  <tr>
    <th width="50%">퍼스널 컬러 진단</th>
    <th width="50%">퍼스널 컬러 결과</th>
  </tr>
  <tr>
    <td><img src="exec/images/사진24.png" alt="퍼스널 컬러 진단" width="100%"></td>
    <td><img src="exec/images/사진11.png" alt="진단 결과" width="100%"></td>
  </tr>
</table>

### 2. AI 의상 추천

상황 · 예산 · 계절을 고르면 취향과 퍼스널 컬러에 맞춰 추천합니다.

- **단벌 추천**: 마음에 드는 한 벌을 찾아 옷장에 담기
- **단계별 세트 추천**: 정한 순서(상의 → 하의 → 아우터)대로, 앞에서 고른 옷에 어울리는 다음 옷을 추천
    - 순서는 자유롭게 정할 수 있습니다.

| 순서 정하기 | 단계별 추천 |
|---|---|
| ![순서 정하기](exec/images/사진15.png) | ![하의 추천](exec/images/사진17.png) |

### 3. 옷장 · 내 코디

추천에서 담은 옷과 세트가 옷장에 모이고, **단품** 혹은 **상·하의·아우터 조합**을 골라 바로 내 코디로 저장합니다.

| 옷장 | 내 코디 |
|---|---|
| ![옷장](exec/images/사진20.png) | ![내 코디](exec/images/사진21.png) |

### 4. 실시간 가상 착장

**Decart API(Lucy)** 를 통해 웹캠 영상에 앞서 조합한 내 코디를 실시간으로 입혀 볼 수 있습니다. 
- 코디별 전환하며 바로 비교할 수 있고,
- 과잉 과금 방지를 위해 1회 최대 120초 시간을 제공합니다.

![실시간 착장](exec/images/사진25.png)

<a id="기술-스택"></a>

<br>

## 🛠️ 기술 스택

| 영역 | 기술 |
| --- | --- |
| **Frontend** | ![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black) ![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white) ![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white) ![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white) ![React Router 8](https://img.shields.io/badge/React%20Router-8-CA4245?style=flat-square&logo=reactrouter&logoColor=white) ![Motion](https://img.shields.io/badge/Motion-14-000000?style=flat-square) ![LiveKit Client](https://img.shields.io/badge/LiveKit%20Client-2.20-1F1F1F?style=flat-square&logo=livekit&logoColor=white) |
| **Backend** | ![Java 21](https://img.shields.io/badge/Java-21-ED8B00?style=flat-square&logo=openjdk&logoColor=white) ![Spring Boot 4.1](https://img.shields.io/badge/Spring%20Boot-4.1-6DB33F?style=flat-square&logo=springboot&logoColor=white) ![Spring Security](https://img.shields.io/badge/Spring%20Security-6DB33F?style=flat-square&logo=springsecurity&logoColor=white) ![Spring Data JPA](https://img.shields.io/badge/Spring%20Data%20JPA-6DB33F?style=flat-square&logo=spring&logoColor=white) ![JWT](https://img.shields.io/badge/JWT-Nimbus%20HS256-000000?style=flat-square&logo=jsonwebtokens&logoColor=white) ![Flyway](https://img.shields.io/badge/Flyway-CC0200?style=flat-square&logo=flyway&logoColor=white) ![WebSocket](https://img.shields.io/badge/WebSocket-010101?style=flat-square) |
| **AI** | ![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white) ![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=flat-square&logo=fastapi&logoColor=white) ![PyTorch 2.7](https://img.shields.io/badge/PyTorch-2.7%20%28CPU%29-EE4C2C?style=flat-square&logo=pytorch&logoColor=white) ![timm ConvNeXt](https://img.shields.io/badge/timm-ConvNeXt-FFD21E?style=flat-square) ![pyfacer](https://img.shields.io/badge/pyfacer-%EC%96%BC%EA%B5%B4%20%ED%8C%8C%EC%8B%B1-3776AB?style=flat-square) |
| **Database** | ![PostgreSQL 18](https://img.shields.io/badge/PostgreSQL-18-4169E1?style=flat-square&logo=postgresql&logoColor=white) ![Redis 7.4](https://img.shields.io/badge/Redis-7.4-FF4438?style=flat-square&logo=redis&logoColor=white) |
| **Storage** | ![Google Cloud Storage](https://img.shields.io/badge/Google%20Cloud%20Storage-4285F4?style=flat-square&logo=googlecloudstorage&logoColor=white) |
| **External API** | ![Decart](https://img.shields.io/badge/Decart-%EC%8B%A4%EC%8B%9C%EA%B0%84%20%EC%B0%A9%EC%9E%A5-7C3AED?style=flat-square) ![Kakao](https://img.shields.io/badge/Kakao%20Login-FFCD00?style=flat-square&logo=kakaotalk&logoColor=black) ![Google](https://img.shields.io/badge/Google%20Login-4285F4?style=flat-square&logo=google&logoColor=white) ![Naver](https://img.shields.io/badge/Naver%20Login-03C75A?style=flat-square&logo=naver&logoColor=white) ![Gmail SMTP](https://img.shields.io/badge/Gmail%20SMTP-EA4335?style=flat-square&logo=gmail&logoColor=white) |
| **API Docs** | ![Swagger springdoc](https://img.shields.io/badge/Swagger-springdoc-85EA2D?style=flat-square&logo=swagger&logoColor=black) |
| **Infrastructure** | ![AWS EC2](https://img.shields.io/badge/AWS%20EC2-FF9900?style=flat-square) ![AWS Amplify](https://img.shields.io/badge/AWS%20Amplify-FF9900?style=flat-square) ![AWS RDS](https://img.shields.io/badge/AWS%20RDS-527FFF?style=flat-square) ![Route 53](https://img.shields.io/badge/Route%2053-8C4FFF?style=flat-square) ![AWS Lambda](https://img.shields.io/badge/AWS%20Lambda-FF9900?style=flat-square) ![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white) ![Docker Compose](https://img.shields.io/badge/Docker%20Compose-2496ED?style=flat-square&logo=docker&logoColor=white) ![Nginx](https://img.shields.io/badge/Nginx-009639?style=flat-square&logo=nginx&logoColor=white) ![Let's Encrypt](https://img.shields.io/badge/Let%27s%20Encrypt-003A70?style=flat-square&logo=letsencrypt&logoColor=white) |
| **IaC** | ![Terraform](https://img.shields.io/badge/Terraform-844FBA?style=flat-square&logo=terraform&logoColor=white) ![Ansible](https://img.shields.io/badge/Ansible-EE0000?style=flat-square&logo=ansible&logoColor=white) |
| **CI/CD** | ![Jenkins](https://img.shields.io/badge/Jenkins-D24939?style=flat-square&logo=jenkins&logoColor=white) ![AWS ECR](https://img.shields.io/badge/AWS%20ECR-FF9900?style=flat-square) ![GitLab Webhook](https://img.shields.io/badge/GitLab%20Webhook-FC6D26?style=flat-square&logo=gitlab&logoColor=white) |
| **Monitoring** | ![Prometheus 3](https://img.shields.io/badge/Prometheus-3-E6522C?style=flat-square&logo=prometheus&logoColor=white) ![Grafana 13](https://img.shields.io/badge/Grafana-13-F46800?style=flat-square&logo=grafana&logoColor=white) ![node-exporter](https://img.shields.io/badge/node--exporter-E6522C?style=flat-square&logo=prometheus&logoColor=white) ![cAdvisor](https://img.shields.io/badge/cAdvisor-4285F4?style=flat-square) ![redis-exporter](https://img.shields.io/badge/redis--exporter-FF4438?style=flat-square&logo=redis&logoColor=white) |
| **Collaboration** | ![GitLab](https://img.shields.io/badge/GitLab-FC6D26?style=flat-square&logo=gitlab&logoColor=white) ![Jira](https://img.shields.io/badge/Jira-0052CC?style=flat-square&logo=jira&logoColor=white) ![Notion](https://img.shields.io/badge/Notion-000000?style=flat-square&logo=notion&logoColor=white) ![Mattermost](https://img.shields.io/badge/Mattermost-0058CC?style=flat-square&logo=mattermost&logoColor=white) |

<a id="시스템-아키텍처"></a>

## 🏗️ 시스템 아키텍처

![시스템 아키텍처](docs/architecture.png)

- 프론트엔드는 Amplify(CloudFront)로 배포하고, API는 EC2의 Nginx 뒤 Spring Boot가 받습니다.
- Spring Boot가 FastAPI(진단 · 추천), Redis, RDS(별도 AWS 계정), 외부 서비스를 호출합니다.
- 의류 이미지는 GCS에서, 착장 영상은 Decart와 브라우저가 직접(WebRTC) 주고받습니다.
- `BE-main` · `FE-main` 머지 시 Jenkins가 바뀐 서비스만 빌드 · 배포합니다.

<a id="폴더-구조"></a>

<br>

## 📁 폴더 구조

```
.
├── frontend/      React SPA
├── backend/       Spring Boot API
├── backend_ai/    FastAPI (퍼스널 컬러 진단 · 의류 추천)
├── ai-models/     진단 모델 가중치 (컨테이너에 볼륨으로 마운트)
├── infra/         Terraform (AWS) · Ansible (EC2 구성 · 모니터링)
├── docs/          API 명세 · 화면 스펙 · 설계 결정
├── exec/          포팅 매뉴얼 · 외부 서비스 · 시연 시나리오
└── scripts/       Git 훅 검사 · Mattermost 알림
```

<a id="로컬-실행"></a>

<br>

## 🚀 로컬 실행

> Docker Desktop, JDK 21, Node.js 22, Python 3.12가 필요합니다. 환경변수는 각 폴더의 `.env.example`을 복사해 채웁니다.

```bash
# Backend (dev 프로필: compose.dev.yaml 의 Redis 자동 기동)
cd backend && ./gradlew bootRun

# AI
cd backend_ai
pip install -r requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu
uvicorn app.main:app --reload --port 8000

# Frontend (http://localhost:5173, /api 는 8080 으로 프록시)
cd frontend && npm ci && npm run dev
```

배포 환경 구성은 [포팅 매뉴얼](exec/포팅매뉴얼.md)을 확인하세요.

<a id="문서"></a>

<br>

## 📚 문서

| 문서 | 내용 |
|---|---|
| [exec/포팅매뉴얼.md](exec/포팅매뉴얼.md) | 버전 · 포트 · 빌드 · 배포 · 환경변수 |
| [exec/외부서비스.md](exec/외부서비스.md) | 소셜 로그인 · Gmail SMTP · Decart 설정 |
| [exec/시연시나리오.md](exec/시연시나리오.md) | 시연 순서와 화면 |
| [docs/API.md](docs/API.md) | API 공통 계약 · 전체 목록 |
| [docs/INDEX.md](docs/INDEX.md) | 기획 · 설계 문서 지도 |
| [infra/README.md](infra/README.md) | 인프라 설계와 구성 |
| [.gitlab/CONTRIBUTING.md](.gitlab/CONTRIBUTING.md) | 브랜치 · 커밋 · MR 규칙 |


## AI 모델 가중치

GitHub 용량 제한(파일당 100MB)으로 `ai-models/` 폴더는 이 저장소에서 제외했습니다.
가중치는 [Releases의 model-weights](https://github.com/tasu1052/LooM/releases/tag/model-weights)에서 받아 아래 경로에 배치하면 됩니다.

| 릴리스 파일 | 배치 경로 |
|---|---|
| `face_parsing.farl.lapa.main_ema_136500_jit191.pt` | `ai-models/facer/` |
| `convnext_base_20261105_v2__best_model.pth` | `ai-models/convnext_base_20261105_v2/best_model.pth` |
| `convnext_base_20261028_v1__best_model.pth` | `ai-models/convnext_base_20261028_v1/best_model.pth` |
