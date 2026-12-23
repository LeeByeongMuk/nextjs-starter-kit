import type { Member } from './member';

const people: [string, string, Member['role'], Member['status'], string][] = [
  ['김서윤', 'seoyun.kim', 'editor', 'active', '2026-12-21'],
  ['이도현', 'dohyun.lee', 'member', 'pending', '2026-12-21'],
  ['박지우', 'jiwoo.park', 'admin', 'active', '2026-12-20'],
  ['한민재', 'minjae.han', 'member', 'active', '2026-12-18'],
  ['최유진', 'yujin.choi', 'editor', 'suspended', '2026-12-17'],
  ['정하린', 'harin.jung', 'member', 'active', '2026-12-16'],
  ['윤시우', 'siwoo.yoon', 'member', 'pending', '2026-12-14'],
  ['신예원', 'yewon.shin', 'editor', 'active', '2026-12-13'],
  ['강민서', 'minseo.kang', 'member', 'active', '2026-12-12'],
  ['장현우', 'hyunwoo.jang', 'admin', 'active', '2026-12-11'],
  ['문지안', 'jian.moon', 'member', 'suspended', '2026-12-08'],
  ['유수빈', 'subin.yoo', 'editor', 'pending', '2026-12-06'],
  ['이선우', 'sunwoo.lee', 'member', 'active', '2026-12-05'],
  ['임수아', 'sua.lim', 'member', 'active', '2026-12-03'],
  ['서정민', 'jungmin.seo', 'editor', 'active', '2026-12-02'],
  ['최하준', 'hajun.choi', 'member', 'active', '2026-12-01'],
  ['김소연', 'soyeon.kim', 'member', 'pending', '2026-11-29'],
  ['안재윤', 'jaeyun.ahn', 'member', 'active', '2026-11-27'],
  ['오지호', 'jiho.oh', 'editor', 'active', '2026-11-25'],
  ['송은채', 'eunchae.song', 'member', 'suspended', '2026-11-23'],
  ['박건우', 'geonwoo.park', 'member', 'active', '2026-11-21'],
  ['황나연', 'nayeon.hwang', 'editor', 'active', '2026-11-18'],
  ['김도윤', 'doyun.kim', 'member', 'active', '2026-11-15'],
  ['조서연', 'seoyeon.cho', 'admin', 'active', '2026-11-12'],
];

/** 가입일이 최근인 순서로 표시하는 가상 회원 명단 */
export const samples: Member[] = people.map(
  ([name, alias, role, status, joinedAt], index) => ({
    id: String(index + 1),
    name,
    email: `${alias}@example.com`,
    role,
    status,
    joinedAt,
  })
);
