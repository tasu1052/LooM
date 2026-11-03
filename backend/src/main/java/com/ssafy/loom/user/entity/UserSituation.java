package com.ssafy.loom.user.entity;

import com.ssafy.loom.global.type.Enums.Situation;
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
@Table(name = "user_situations")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserSituation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_situation_id")
    private Integer id;

    @Column(name = "user_id", nullable = false)
    private Integer userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Situation situation;

    public static UserSituation of(Integer userId, Situation situation) {
        UserSituation row = new UserSituation();
        row.userId = userId;
        row.situation = situation;
        return row;
    }
}
