---
paths:
  - 'src/**/*.tsx'
  - 'src/**/*.module.{{extension}}'
  - 'src/styles/**'
  - 'vendor/ui/src/**'
---

# {{style}} 스타일 가이드

## 1. 컴포넌트 스타일

컴포넌트와 같은 디렉터리에 `컴포넌트명.module.{{extension}}` 파일을 둔다. 역할과 상태로 클래스 이름을 짓고 같은 슬라이스 안에서 상대 경로로 불러온다. 조건에 따라 클래스를 선택할 때는 삼항 연산자를 사용한다.

```tsx
import styles from './Title.module.{{extension}}';

export function Title() {
  return <h1 className={styles.heading}>서비스 이름</h1>;
}
```

```{{extension}}
.heading {
  color: var(--ink);
  text-wrap: balance;
}
```

전역 스타일은 `src/styles/globals.css`에서 가져온다. `@frontend-kit/ui/styles.css`가 공통 입력 요소, 키보드 초점과 동작 줄이기 설정을 관리한다. 화면별 스타일을 전역 선택자에 추가하지 않는다.

## 2. 색상과 다크 모드

`@frontend-kit/tokens/styles.css`의 색상 변수가 운영체제의 다크 모드 설정을 따른다. 배경은 `--paper`와 `--surface`, 텍스트는 `--ink`와 `--muted`, 테두리는 `--line`을 사용한다. 동작과 초점은 `--accent`, 오류는 `--danger`로 표시한다.

## 3. 반응형 화면과 접근성

작은 화면부터 배치하고 긴 제목과 URL이 줄바꿈되는지 확인한다. 링크와 버튼의 터치 영역은 최소 44px, 주요 입력 요소의 높이는 48px 이상을 유지한다. 본문에는 16px 이상 글꼴을 쓴다.

화면마다 `main`과 `h1`을 하나씩 둔다. 본문으로 건너뛰는 링크와 `:focus-visible` 표시를 유지한다. 로딩에는 `status`, 오류에는 `alert`를 사용한다. 입력 오류는 `aria-invalid`와 `aria-describedby`로 연결한다. 애니메이션은 `prefers-reduced-motion`을 따른다.
