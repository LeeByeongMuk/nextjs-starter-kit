import { isApiMode, useReadOnly } from '@shared/api/admin';
import { FileText, LayoutPanelTop, PanelsTopLeft, Users } from 'lucide-react';
import { lazy } from 'react';
import { NavLink, useLocation } from 'react-router';

import ResetSamples from './ResetSamples';

const LogoutButton = lazy(async () => ({
  default: (await import('@features/session-access')).LogoutButton,
}));

const links = [
  { to: '/members', label: '회원 관리', Icon: Users },
  { to: '/posts', label: '게시글 관리', Icon: FileText },
  { to: '/board', label: '공지 홈', Icon: LayoutPanelTop },
];

export default function AdminNavigation() {
  const { pathname } = useLocation();
  const server = isApiMode();
  const readOnly = useReadOnly();
  const status = readOnly ? '읽기 전용' : '서버 예제';
  const editing = pathname.startsWith('/posts/');
  return (
    <aside className="flex flex-wrap items-center justify-between gap-x-3 border-b border-line bg-surface px-4 pt-2 pb-3 sm:px-8 lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:flex-nowrap lg:items-stretch lg:justify-start lg:overflow-y-auto lg:border-r lg:border-b-0 lg:px-5 lg:pt-11 lg:pb-5">
      <div className="flex min-h-12 items-center gap-2.5 font-bold tracking-tight lg:px-3 lg:text-lg">
        <span className="grid size-8 place-items-center rounded-lg bg-accent text-inverse">
          <PanelsTopLeft size={20} aria-hidden />
        </span>
        <div>
          운영 콘솔
          <p className="text-xs font-normal text-muted lg:hidden">
            {server ? status : '이 브라우저에만 저장'}
          </p>
        </div>
      </div>
      <nav
        aria-label="관리 메뉴"
        className="order-3 mt-2 flex w-full gap-1 lg:order-none lg:mt-10 lg:flex-col lg:gap-1.5"
      >
        {links.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex min-h-11 flex-1 items-center justify-center gap-2.5 rounded-md px-3 text-sm lg:justify-start lg:text-base ${isActive ? 'bg-accent-soft font-semibold text-accent' : 'font-medium text-muted hover:bg-paper hover:text-ink'}`
            }
          >
            <Icon size={18} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="lg:mt-auto lg:border-t lg:border-line lg:px-3 lg:pt-5">
        <p className="hidden text-sm font-semibold lg:block">
          {server ? status : '예제 데이터'}
        </p>
        <p className="mt-1 hidden text-sm leading-6 text-muted lg:block">
          {readOnly
            ? '회원과 게시글을 조회할 수 있습니다.'
            : server
              ? '서버를 다시 시작하면 예제 데이터가 초기화됩니다.'
              : '변경 사항은 이 브라우저에만 저장됩니다.'}
        </p>
        {server ? (
          <LogoutButton />
        ) : editing ? (
          <span className="text-sm text-muted lg:hidden">예제 데이터</span>
        ) : (
          <ResetSamples />
        )}
      </div>
    </aside>
  );
}
