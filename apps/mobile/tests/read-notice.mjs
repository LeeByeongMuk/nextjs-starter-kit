import {
  loadNotice,
  loadNotices,
} from '../src/entities/notice/api/noticeService.ts';

const signal = AbortSignal.timeout(15000);
const [list, detail] = await Promise.all([
  loadNotices(1, signal),
  loadNotice(process.argv[2], signal),
]);
process.stdout.write(JSON.stringify({ list, detail }));
