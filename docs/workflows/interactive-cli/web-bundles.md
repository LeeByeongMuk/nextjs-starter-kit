# 웹 조합별 초기 번들 크기

Node 26.13.1과 npm 11.20.0에서 A2UI를 포함한 독립 앱을 프로덕션으로 빌드하고 Chromium의 1280px 화면으로 측정했다. 비교 대상은 각 앱의 Tailwind와 기본 UI 조합이다. 크기는 파일별로 gzip을 적용한 JS와 CSS의 합계이며, 브라우저의 요청 순서와 빌드 환경에 따라 달라질 수 있다.

[측정 기준 및 재실행 방법](../../../README.md#검증)

```sh
npm run test:generated -- --all
```

| 앱    | 브라우저 | 스타일/UI        | JS (KiB) | CSS (KiB) | gzip 합계 (KiB) | 기본 대비 (KiB) |
| ----- | -------- | ---------------- | -------: | --------: | --------------: | --------------: |
| next  | chromium | tailwind/kit     |   1069.6 |      23.2 |           311.3 |            기준 |
| next  | chromium | tailwind/shadcn  |   1125.4 |      24.1 |           329.5 |           +18.2 |
| next  | chromium | tailwind/mui     |   1229.5 |      24.3 |           365.7 |           +54.4 |
| next  | chromium | tailwind/antd    |   1399.3 |      24.2 |           424.3 |          +113.0 |
| next  | chromium | tailwind/base    |   1134.1 |      23.2 |           333.6 |           +22.3 |
| next  | chromium | tailwind/none    |   1069.6 |      23.2 |           311.3 |            +0.0 |
| next  | chromium | css-modules/kit  |   1069.9 |       9.7 |           309.0 |            -2.3 |
| next  | chromium | css-modules/none |   1069.9 |       9.7 |           309.0 |            -2.3 |
| next  | chromium | scss/kit         |   1072.9 |       9.7 |           310.4 |            -0.9 |
| next  | chromium | scss/none        |   1069.9 |       9.7 |           309.0 |            -2.4 |
| admin | chromium | tailwind/kit     |    901.5 |      33.8 |           268.1 |            기준 |
| admin | chromium | tailwind/shadcn  |    957.2 |      34.8 |           287.5 |           +19.4 |
| admin | chromium | tailwind/mui     |   1057.6 |      34.8 |           321.4 |           +53.3 |
| admin | chromium | tailwind/antd    |   1199.7 |      34.3 |           364.5 |           +96.4 |
| admin | chromium | tailwind/base    |    962.5 |      34.1 |           290.0 |           +21.9 |
| admin | chromium | tailwind/none    |    901.5 |      33.8 |           268.1 |             0.0 |
| admin | chromium | css-modules/kit  |    900.5 |      12.0 |           264.2 |            -3.9 |
| admin | chromium | css-modules/none |    900.5 |      12.0 |           264.2 |            -3.9 |
| admin | chromium | scss/kit         |    900.5 |      12.0 |           264.2 |            -3.9 |
| admin | chromium | scss/none        |    900.5 |      12.0 |           264.2 |            -3.9 |
