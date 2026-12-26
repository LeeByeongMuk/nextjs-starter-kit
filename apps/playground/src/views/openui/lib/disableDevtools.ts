// OpenUI 1.4.2가 개발 모드에서 CDN 스크립트를 자동으로 불러오기 전에 차단한다.
if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
  Reflect.set(window, Symbol.for('openui.devtools.autoMount'), true);
}
