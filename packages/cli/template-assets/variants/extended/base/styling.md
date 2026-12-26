## Base UI

`vendor/ui/src/`에서 Base UI 버튼·입력과 대화상자를 감싼다. `@frontend-kit/ui`를 통해 네이티브 속성과 ref를 전달한다. 확인에는 `AlertDialog.Root`, 일반 창에는 `Dialog.Root`를 사용한다. 대화상자 제목과 설명을 연결하고 닫힌 후 초점을 확인한다. Base UI 전용 CSS 초기화는 필요하지 않다.
