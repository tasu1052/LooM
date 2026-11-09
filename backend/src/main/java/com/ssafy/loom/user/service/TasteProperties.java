package com.ssafy.loom.user.service;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * application.properties 의 {@code loom.recommend.*} (DECISIONS #93).
 *
 * @param likeWeight 좋아요 한 번의 무게. 고른 사진 한 장 = 1 기준 (기본 0.5). 근거 없는 시작값이라 지표를 보고 바꾼다. 싫어요는 취향에 넣지 않아
 *     무게가 없다
 */
@ConfigurationProperties(prefix = "loom.recommend")
public record TasteProperties(@DefaultValue("0.5") double likeWeight) {

    public TasteProperties {
        if (likeWeight < 0) {
            throw new IllegalArgumentException("loom.recommend.like-weight 는 0 이상이어야 합니다");
        }
    }
}
