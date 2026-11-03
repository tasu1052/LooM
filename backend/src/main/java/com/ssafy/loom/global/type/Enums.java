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

    /** 퍼스널 컬러 진단 상태 (#56). PENDING → PROCESSING → COMPLETED | FAILED */
    public enum DiagnosisStatus {
        PENDING,
        PROCESSING,
        COMPLETED,
        FAILED
    }
}
