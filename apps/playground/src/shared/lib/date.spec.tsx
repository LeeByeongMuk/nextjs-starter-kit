import { getFormattedDate } from './date';

describe('날짜 표시', () => {
  test('날짜를 한국어 형식으로 표시한다', () => {
    expect(getFormattedDate('2026-09-01T00:00:00')).toBe('2026. 9. 1.');
  });

  test('시각 없이 받은 윤일은 사용자 시간대와 관계없이 그대로 표시한다', () => {
    expect(getFormattedDate('2024-02-29')).toBe('2024. 2. 29.');
  });

  test('시간대가 있는 시각은 사용자 현지 날짜로 표시한다', () => {
    const midnight = new Date(2027, 0, 1);
    expect(getFormattedDate(midnight.toISOString())).toBe('2027. 1. 1.');
  });

  test('시차로 UTC 날짜가 달라지는 윤일도 유효하다', () => {
    const instant = new Date('2024-03-01T01:30:00Z');
    expect(getFormattedDate('2024-02-29T23:30:00-02:00')).toBe(
      instant.toLocaleDateString('ko-KR')
    );
  });

  test.each([
    '',
    'invalid-date',
    '2026-02-29',
    '2024-02-30T00:00:00',
    '2026-04-31T23:30:00-02:00',
    '2026-13-01',
  ])('비어 있거나 유효하지 않은 값 %p는 빈 문자열로 표시한다', date => {
    expect(getFormattedDate(date)).toBe('');
  });
});
