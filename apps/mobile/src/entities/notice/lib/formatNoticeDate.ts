const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

/** 공지 수정일을 기기 시간대에 맞춰 표시한다. */
export function formatNoticeDate(value: string) {
  return dateFormat.format(new Date(value)) + ' 수정';
}
