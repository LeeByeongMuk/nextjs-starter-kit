import { connection } from 'next/server';

import { noticeSource, readFlag } from '../config/live';
import preferences from '../config/preferences.json';
import { PreferencesDefinitionSchema } from '../model/form';
import LivePanel from './LivePanel';

/** 요청마다 서버 설정을 확인해 활성화된 폼 정의만 전달한다. */
export default async function LiveView() {
  await connection();
  const flag = readFlag(process.env.LIVE_PREFERENCES);
  const definition =
    flag === 'on'
      ? PreferencesDefinitionSchema.safeParse(preferences).data
      : flag;
  return (
    <LivePanel source={noticeSource()} definition={definition ?? 'invalid'} />
  );
}
