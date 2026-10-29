package com.ssafy.loom.global.response;

import java.util.List;
import org.springframework.data.domain.Page;

/** API.md 1.5 목록 조회 공통. */
public record PageResponse<T>(
        List<T> items, int page, int size, long totalElements, int totalPages) {

    public static <T> PageResponse<T> of(Page<T> page) {
        return new PageResponse<>(
                page.getContent(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages());
    }

    /** 이미 메모리에 있는 전체 목록을 잘라 돌려준다. 범위 밖은 빈 배열. */
    public static <T> PageResponse<T> slice(List<T> all, int page, int size) {
        int from = Math.min(page * size, all.size());
        int to = Math.min(from + size, all.size());
        int totalPages = (int) Math.ceil((double) all.size() / size);
        return new PageResponse<>(all.subList(from, to), page, size, all.size(), totalPages);
    }
}
