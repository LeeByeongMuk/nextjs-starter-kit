## Material UI

화면에서는 `@frontend-kit/ui`를 사용하세요. `vendor/ui/src`에서 버튼은 Material UI의 `Button`, 입력은 `InputBase`, 대화상자와 확인 창은 `Dialog`를 사용합니다. React Hook Form에서 전달한 `ref`는 `inputRef`를 통해 실제 입력 요소에 연결됩니다.

`MaterialProvider.tsx`는 `@frontend-kit/tokens`의 밝은 색과 어두운 색을 브라우저 설정에 맞춰 적용합니다. 공통 스타일은 [Tailwind CSS 4 통합 가이드](https://mui.com/material-ui/integrations/tailwindcss/tailwindcss-v4/)에 따라 `src/styles/globals.css`의 `mui` 레이어 다음에 배치합니다.
