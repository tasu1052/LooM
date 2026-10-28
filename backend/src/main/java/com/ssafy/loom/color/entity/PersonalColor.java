package com.ssafy.loom.color.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 12톤 시드 (#58). 팔레트·진단은 COLOR 작업에서. */
@Entity
@Table(name = "personal_color")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PersonalColor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "personal_color_id")
    private Integer id;

    @Column(nullable = false)
    private String code;

    @Column(nullable = false)
    private String season;

    @Column(name = "name_ko", nullable = false)
    private String nameKo;

    private String description;
}
