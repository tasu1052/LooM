# 의류 초기 데이터 (clothes_seed.sql)

용량(약 14MB) 때문에 저장소에서 빼고 Google Drive 에 올려 두었습니다.

- 다운로드: https://drive.google.com/file/d/1xKIK1YaBRUcI3y4dILTnq7oLu_NWbrJz/view?usp=sharing

`clothes` 테이블 초기 데이터 10,156개 상품입니다. Flyway 마이그레이션(V1~V11)을 적용한 뒤 실행합니다. 이미 있는 상품은 건너뛰므로 여러 번 실행해도 안전합니다.

```bash
psql -h <host> -U <user> -d loompostgres -v ON_ERROR_STOP=1 -f clothes_seed.sql
```
