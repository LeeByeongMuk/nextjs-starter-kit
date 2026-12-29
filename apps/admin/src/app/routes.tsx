import { BoardDraftContext, createBoardDraft } from '@entities/board';
import { createPostDraft, PostDraftContext } from '@entities/post';
import { Spinner, Toaster } from '@frontend-kit/ui';
import { isApiMode } from '@shared/api/admin';
import { CollectionReadError } from '@shared/lib/collection';
import { AdminNavigation, ResetSamples } from '@widgets/admin-navigation';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  Link,
  Navigate,
  Outlet,
  type RouteObject,
  useLocation,
  useNavigation,
  useRouteError,
} from 'react-router';

const SessionGate = lazy(async () => ({
  default: (await import('@features/session-access')).SessionGate,
}));

function createDrafts() {
  const post = createPostDraft();
  const board = createBoardDraft();
  return {
    post,
    board,
    start(scope?: string) {
      post.start(scope);
      board.start(scope);
    },
    interrupt() {
      post.interrupt();
      board.interrupt();
    },
  };
}

function AdminRoot() {
  const [draft] = useState(createDrafts);
  return isApiMode() ? (
    <Suspense fallback={<Spinner />}>
      <SessionGate recovery={draft}>
        <PostDraftContext value={draft.post}>
          <BoardDraftContext value={draft.board}>
            <Layout />
          </BoardDraftContext>
        </PostDraftContext>
      </SessionGate>
    </Suspense>
  ) : (
    <Layout />
  );
}

function Layout() {
  const { pathname } = useLocation();
  const navigation = useNavigation();
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);

  useEffect(() => {
    const heading = main.current?.querySelector('h1');
    document.title = heading
      ? heading.textContent + ' · 운영 콘솔'
      : '운영 콘솔';
    const moved =
      previousPath.current !== '/' && previousPath.current !== pathname;
    previousPath.current = pathname;
    if (moved && !main.current?.contains(document.activeElement)) {
      heading?.focus({ preventScroll: true });
      main.current?.scrollIntoView?.({ block: 'start' });
    }
  }, [pathname]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#content"
        className="sr-only z-10 rounded bg-surface text-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:p-3"
      >
        본문으로 이동
      </a>
      <AdminNavigation />
      <main
        id="content"
        tabIndex={-1}
        ref={main}
        className="mx-auto w-full min-w-0 max-w-6xl px-4 pt-6 pb-12 focus-visible:-outline-offset-4 sm:px-8 sm:pt-10 lg:px-10 xl:px-14 xl:pt-12"
      >
        {navigation.state === 'loading' && (
          <p role="status" className="sr-only">
            화면을 불러오는 중입니다.
          </p>
        )}
        <Outlet />
      </main>
      <Toaster />
    </div>
  );
}

function NotFound() {
  return (
    <div className="space-y-4">
      <h1 tabIndex={-1} className="text-2xl font-bold">
        페이지를 찾을 수 없습니다
      </h1>
      <Link
        className="inline-flex min-h-11 items-center text-accent underline underline-offset-4"
        to="/members"
        replace
      >
        회원 목록으로 돌아가기
      </Link>
    </div>
  );
}

function ErrorPage() {
  const error = useRouteError();
  const storageError = !isApiMode() && error instanceof CollectionReadError;
  return (
    <main className="mx-auto max-w-lg space-y-4 px-5 pt-24">
      <h1 className="text-2xl font-bold">
        {storageError
          ? '예제 데이터를 읽을 수 없습니다'
          : '화면을 불러올 수 없습니다'}
      </h1>
      <p className="text-muted">
        {storageError
          ? '브라우저의 저장 권한을 확인해 주세요. 저장한 값이 손상되었다면 예제를 초기화할 수 있습니다.'
          : '연결을 확인한 뒤 다시 시도해 주세요.'}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-11 rounded bg-accent px-4 font-semibold text-inverse hover:bg-accent-hover"
        >
          다시 시도
        </button>
        {storageError && <ResetSamples />}
        <Link
          to="/members"
          replace
          className="inline-flex min-h-11 items-center text-accent underline underline-offset-4"
        >
          회원 목록
        </Link>
      </div>
      <Toaster />
    </main>
  );
}

const loadPostEditor = async () => ({
  Component: (await import('@views/post-editor')).PostEditorView,
});

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: AdminRoot,
    ErrorBoundary: ErrorPage,
    HydrateFallback: Spinner,
    children: [
      { index: true, element: <Navigate to="/members" replace /> },
      {
        path: 'members',
        lazy: async () => ({
          Component: (await import('@views/members')).MembersView,
        }),
      },
      {
        path: 'posts',
        lazy: async () => ({
          Component: (await import('@views/posts')).PostsView,
        }),
      },
      {
        path: 'board',
        lazy: async () => ({
          Component: (await import('@views/page-builder')).PageBuilderView,
        }),
      },
      { path: 'posts/new', lazy: loadPostEditor },
      { path: 'posts/:postId/edit', lazy: loadPostEditor },
      { path: '*', Component: NotFound },
    ],
  },
];
