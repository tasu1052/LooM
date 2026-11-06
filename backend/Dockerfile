# syntax=docker/dockerfile:1

# ---------- 1. Build ----------
FROM eclipse-temurin:21-jdk AS builder
WORKDIR /workspace

# 의존성 정의만 먼저 복사해 소스 변경 시에도 의존성 레이어 캐시를 재사용
COPY gradlew settings.gradle build.gradle ./
COPY gradle gradle
RUN --mount=type=cache,target=/root/.gradle \
    chmod +x gradlew && ./gradlew dependencies --no-daemon -q > /dev/null

COPY src src
# 테스트는 CI 단계에서 따로 수행 (컨텍스트 로딩 테스트는 DB가 필요)
RUN --mount=type=cache,target=/root/.gradle \
    ./gradlew bootJar --no-daemon -x test \
 && cp build/libs/*.jar application.jar

# Spring Boot 레이어 단위로 분리 → 소스만 바뀌면 application 레이어만 새로 push/pull
RUN java -Djarmode=tools -jar application.jar extract --layers --destination extracted

# ---------- 2. Runtime ----------
FROM eclipse-temurin:21-jre
WORKDIR /app

RUN groupadd --system spring && useradd --system --gid spring --no-create-home spring

# 변경이 적은 순서대로 복사
COPY --from=builder /workspace/extracted/dependencies/ ./
COPY --from=builder /workspace/extracted/spring-boot-loader/ ./
COPY --from=builder /workspace/extracted/snapshot-dependencies/ ./
COPY --from=builder /workspace/extracted/application/ ./

USER spring

# 컨테이너 메모리 한도 기준으로 힙 크기 결정
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75.0 -Duser.timezone=Asia/Seoul"

# 8080 API (Nginx 프록시) · 8081 actuator (같은 compose 네트워크의 Prometheus 만, 호스트에 열지 않음)
EXPOSE 8080 8081
ENTRYPOINT ["java", "-jar", "application.jar"]
