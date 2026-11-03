package com.ssafy.loom.user.entity;

import com.ssafy.loom.global.type.Enums.Style;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "user_styles")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserStyle {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_style_id")
    private Integer id;

    @Column(name = "user_id", nullable = false)
    private Integer userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Style style;

    public static UserStyle of(Integer userId, Style style) {
        UserStyle row = new UserStyle();
        row.userId = userId;
        row.style = style;
        return row;
    }
}
