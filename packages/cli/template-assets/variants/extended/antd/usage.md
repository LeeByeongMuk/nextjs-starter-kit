## Ant Design 구성

`vendor/ui/src/`의 `Button`, `Input`, `Dialog`가 [Ant Design](https://ant.design/components/overview/)으로 동작합니다. 화면에서는 `@frontend-kit/ui`를 통해 가져오세요. `ConfirmDialog`는 취소 버튼에 먼저 초점을 둡니다. 입력에 React Hook Form을 사용할 때는 `useController`의 `field`를 전달해 값과 초기화를 동기화하세요.
