import DOMPurify from 'dompurify';

/** 상세 화면에서 표시할 수 있는 내용이 남을 때만 정제한 HTML을 반환한다. */
export function getPostMarkup(contents: string) {
  if (typeof window === 'undefined') return null;
  const html = DOMPurify.sanitize(contents, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form'],
    FORBID_ATTR: ['style', 'hidden'],
  });
  const template = document.createElement('template');
  template.innerHTML = html;
  const visible =
    template.content.textContent?.trim() ||
    template.content.querySelector('img, video, audio, hr');
  return visible ? { __html: html } : null;
}
