import { z } from 'zod';

import {
  CollectionReadError,
  readCollection,
  removeCollection,
  saveCollection,
} from './collection';

const schema = z.array(z.string());
const read = () => readCollection('samples', schema, ['초기값']);

test('첫 방문과 마지막 항목까지 지운 상태를 구분하고 요청한 목록만 초기화한다', () => {
  expect(read()).toEqual(['초기값']);
  saveCollection('samples', []);
  saveCollection('other', ['남겨 둘 값']);
  expect(read()).toEqual([]);
  removeCollection('samples');
  expect(read()).toEqual(['초기값']);
  expect(readCollection('other', schema, [])).toEqual(['남겨 둘 값']);
});

test.each(['{', '{"name":"invalid"}', '[0]'])(
  '손상되었거나 형식이 다른 데이터는 덮어쓰지 않는다 (%s)',
  value => {
    saveCollection('samples', []);
    const key = localStorage.key(0);
    if (!key) throw new Error('저장 키가 없습니다.');
    localStorage.setItem(key, value);
    expect(read).toThrow(CollectionReadError);
    expect(localStorage.getItem(key)).toBe(value);
  }
);
