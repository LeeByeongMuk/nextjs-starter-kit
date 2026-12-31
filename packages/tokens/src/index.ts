/** 웹 CSS 변수와 같은 역할의 라이트·다크 색상이다. */
export const palette = {
  light: {
    paper: '#faf9f6',
    surface: '#ffffff',
    ink: '#202c2d',
    muted: '#596664',
    line: '#ced7d2',
    accent: '#0f766e',
    accentHover: '#115e59',
    accentSoft: '#e5f1ec',
    inverse: '#ffffff',
    danger: '#b42332',
    skeleton: '#e1e7e2',
  },
  dark: {
    paper: '#151b1d',
    surface: '#1c2528',
    ink: '#edf2f0',
    muted: '#b3c0bd',
    line: '#475854',
    accent: '#83d5c7',
    accentHover: '#afe8dc',
    accentSoft: '#233d37',
    inverse: '#14231e',
    danger: '#ffb3bb',
    skeleton: '#34443f',
  },
} as const;
