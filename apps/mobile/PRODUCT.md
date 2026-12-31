# 모바일 첫 화면

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

서버 없이 iOS와 Android에서 첫 화면을 만들고 공통 입력과 화면 전환을 확인하려는 개발자.

## Product Purpose

서비스 이름과 선택한 소개가 첫 화면에 어떻게 보이는지 확인하고, 편집 화면으로 돌아와 다시 수정할 수 있다.

## Capabilities and Constraints

편집 상태와 미리보기는 앱 메모리에만 보관한다. 초기화는 확인 후 적용한다. 미리보기에 직접 진입하면 기본 내용을 보여 준다. 로그인과 API 서버가 필요 없다.

## Brand Commitments

한국어로 안내하고 기기 테마와 시스템 글자 크기를 따른다. `@frontend-kit/ui-native`의 색상과 컴포넌트를 사용한다.

## Evidence on Hand

편집은 `src/features/project-preview/`, 미리보기는 `src/views/preview/`, 화면 이동 검증은 `tests/routes.spec.tsx`에 있다.

## Accessibility & Inclusion

작은 화면이나 가로 화면에서도 키보드와 안전 영역을 고려한다. 터치와 화면 읽기 모두에서 선택 상태와 입력 오류, 초기화 결과를 확인할 수 있어야 한다.
