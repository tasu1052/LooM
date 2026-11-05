package com.ssafy.loom.global.type;

/** API.md 4장 Enum. 새 값은 API.md 에 먼저 추가한다. */
public final class Enums {

    private Enums() {}

    public enum Category {
        ALL,
        TOP,
        BOTTOM,
        OUTER,
        SHOES,
        HAT
    }

    public enum Style {
        FORMAL_CLASSIC,
        CASUAL_DAILY,
        STREET_HIPHOP,
        AMEKAJI_GORPCORE
    }

    public enum Situation {
        DAILY,
        WORK,
        FORMAL,
        DATE,
        EXERCISE,
        TRAVEL
    }

    /** 가입 방식 (#84). AUTH-08 경로는 EMAIL 을 뺀 소문자 값. */
    public enum AuthProvider {
        EMAIL("이메일"),
        KAKAO("카카오"),
        GOOGLE("구글"),
        NAVER("네이버");

        /** 안내 문구용 이름. 넷 다 "로" 가 붙는다 (이메일로 · 카카오로 · 구글로 · 네이버로) */
        private final String displayName;

        AuthProvider(String displayName) {
            this.displayName = displayName;
        }

        public String displayName() {
            return displayName;
        }

        public boolean isSocial() {
            return this != EMAIL;
        }
    }

    public enum AgeGroup {
        UNDER_20,
        EARLY_TWENTIES,
        LATE_TWENTIES,
        THIRTIES_PLUS
    }

    public enum Gender {
        MALE,
        FEMALE
    }

    public enum Fit {
        SLIM,
        STANDARD,
        OVER
    }

    public enum Season {
        SPRING_AUTUMN,
        SUMMER,
        WINTER
    }

    public enum ClosetType {
        ALL,
        SINGLE,
        SET
    }

    public enum Feedback {
        LIKE,
        DISLIKE
    }

    public enum VerificationPurpose {
        SIGNUP,
        PASSWORD_RESET
    }

    /** AUTH-08 응답 status. 기존 회원이면 LOGIN, 처음 온 사용자면 SIGNUP_REQUIRED (#85). */
    public enum OAuthLoginStatus {
        LOGIN,
        SIGNUP_REQUIRED
    }

    /** 퍼스널 컬러 진단 상태 (#56). PENDING → PROCESSING → COMPLETED | FAILED */
    public enum DiagnosisStatus {
        PENDING,
        PROCESSING,
        COMPLETED,
        FAILED
    }
}
