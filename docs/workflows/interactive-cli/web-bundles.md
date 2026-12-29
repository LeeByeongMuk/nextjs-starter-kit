# 웹 조합별 초기 번들 크기

## A2UI 초기 화면

아래 표는 공지 기능을 추가하기 전인 `f9b11d9`까지의 기준값이다. 검증 명령은 실행한 브랜치에서 선택한 조합을 새로 빌드한다.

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
| next  | chromium | tailwind/antd    |   1399.5 |      24.2 |           424.4 |          +113.1 |
| next  | chromium | tailwind/base    |   1134.1 |      23.2 |           333.6 |           +22.3 |
| next  | chromium | tailwind/none    |   1069.6 |      23.2 |           311.3 |            +0.0 |
| next  | chromium | css-modules/kit  |   1069.9 |       9.7 |           309.0 |            -2.3 |
| next  | chromium | css-modules/none |   1069.9 |       9.7 |           309.0 |            -2.3 |
| next  | chromium | scss/kit         |   1072.9 |       9.7 |           310.4 |            -0.9 |
| next  | chromium | scss/none        |   1069.9 |       9.7 |           309.0 |            -2.4 |
| admin | chromium | tailwind/kit     |    901.5 |      33.8 |           268.1 |            기준 |
| admin | chromium | tailwind/shadcn  |    957.2 |      34.8 |           287.5 |           +19.4 |
| admin | chromium | tailwind/mui     |   1057.6 |      34.8 |           321.4 |           +53.3 |
| admin | chromium | tailwind/antd    |   1199.9 |      34.3 |           364.6 |           +96.5 |
| admin | chromium | tailwind/base    |    962.5 |      34.1 |           290.0 |           +21.9 |
| admin | chromium | tailwind/none    |    901.5 |      33.8 |           268.1 |             0.0 |
| admin | chromium | css-modules/kit  |    900.5 |      12.0 |           264.2 |            -3.9 |
| admin | chromium | css-modules/none |    900.5 |      12.0 |           264.2 |            -3.9 |
| admin | chromium | scss/kit         |    900.5 |      12.0 |           264.2 |            -3.9 |
| admin | chromium | scss/none        |    900.5 |      12.0 |           264.2 |            -3.9 |

## 공지 예제를 포함한 앱

`feat/notice-sample`에서 같은 브라우저와 화면 크기로 `/a2ui`를 다시 측정했다. Next에는 `--a2ui --notices`를 지정하고 Admin에는 `--a2ui`를 지정했다. 모든 앱을 같은 방식으로 생성하고 측정했으며, Next는 Turbopack을 사용했다. 기본 대비 값은 같은 앱의 Tailwind와 기본 UI 조합에 대한 차이다. 각 값은 JS와 CSS를 파일별로 gzip 압축한 합계이며 공지 화면에 진입한 뒤의 추가 요청은 포함하지 않는다.

```sh
npm run test:generated -- --all --notices
```

| 스타일/UI        | Next (KiB) | 기본 대비 (KiB) | Admin (KiB) | 기본 대비 (KiB) |
| ---------------- | ---------: | --------------: | ----------: | --------------: |
| tailwind/kit     |      312.0 |            기준 |       268.2 |            기준 |
| tailwind/shadcn  |      331.8 |           +19.8 |       287.5 |           +19.4 |
| tailwind/mui     |      366.3 |           +54.3 |       321.4 |           +53.3 |
| tailwind/antd    |      426.5 |          +114.5 |       364.6 |           +96.5 |
| tailwind/base    |      334.4 |           +22.4 |       290.2 |           +22.0 |
| tailwind/none    |      312.0 |            +0.0 |       268.2 |            +0.0 |
| css-modules/kit  |      311.1 |            -0.9 |       264.2 |            -3.9 |
| css-modules/none |      309.5 |            -2.5 |       264.2 |            -3.9 |
| scss/kit         |      311.1 |            -0.9 |       264.2 |            -3.9 |
| scss/none        |      311.1 |            -0.9 |       264.2 |            -3.9 |
