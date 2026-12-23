import { z } from 'zod';

const calendarDate = z.iso.date();
const dateOnlyFormat = new Intl.DateTimeFormat('ko-KR', { timeZone: 'UTC' });
const localFormat = new Intl.DateTimeFormat('ko-KR');

/** ISO 날짜는 그대로, 시각은 현지 날짜로 표시하며 유효하지 않은 값은 비운다. */
export const getFormattedDate = (date: string) => {
  if (!date) return '';
  const value = date.trim();
  const day = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (day && !calendarDate.safeParse(day).success) return '';

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return (day === value ? dateOnlyFormat : localFormat).format(parsed);
};
