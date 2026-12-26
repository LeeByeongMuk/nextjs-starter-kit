## shadcn/ui

`vendor/ui/src`의 `Button`, `Input`, `Dialog`는 [shadcn/ui New York 원본](https://github.com/shadcn-ui/ui/tree/7d685c2bd1f478c9227ccf762c5724d98d15bbcd/apps/v4/registry/new-york-v4/ui)의 `button.tsx`, `input.tsx`, `dialog.tsx`를 이 앱에 맞게 수정했습니다. [MIT 라이선스](vendor/ui/LICENSE.shadcn.md)를 함께 보관하세요.

- 화면에서는 `@frontend-kit/ui`를 사용하세요. 버튼의 `asChild`는 Radix Slot에, `Dialog`와 `ConfirmDialog`의 포털과 초점 제어는 Radix Dialog에 연결했습니다.
- `vendor/ui/src/styles.css`에서 기본색·입력 테두리·오류 색을 공통 토큰에 연결합니다. 버튼의 상태별 스타일은 `Button.tsx`에서 직접 관리합니다.
- [components.json](https://ui.shadcn.com/docs/components-json)의 별칭은 새 컴포넌트를 `src/shared/ui`에 추가하도록 설정합니다. 새 소스가 `cn`이나 `cva`를 가져오면 이 앱에서 제공하지 않는 도우미이므로 사용처를 템플릿 리터럴과 조건식으로 바꾸세요. 수정 후 `npm run tsc`와 `npm run lint`로 확인하세요.
