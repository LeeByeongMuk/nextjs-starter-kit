import 'server-only';

/** 미설정일 때만 기본값을 쓰고 잘못된 값은 기능별로 차단한다. */
export function readFlag(value: string | undefined) {
  if (value === undefined || value === 'true') return 'on';
  return value === 'false' ? 'off' : 'invalid';
}

/** 서버 주소는 브라우저에 전달하지 않는다. */
export function noticeSource() {
  const flag = readFlag(process.env.LIVE_NOTIFICATIONS);
  if (flag !== 'on') return flag;
  const base = process.env.APP_API_URL;
  if (base === undefined) return 'sample';
  const url = URL.parse(base);
  if (
    !url ||
    base !== base.trim() ||
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    /[?#]/.test(base)
  )
    return 'invalid';
  return 'api';
}
