import Link from 'next/link';

/** 알 수 없는 경로에서 시작 화면으로 이동할 수 있게 한다. */
export default function NotFound() {
  return (
    <section className="space-y-5">
      <h1 className="text-3xl font-semibold text-balance">
        페이지를 찾을 수 없습니다.
      </h1>
      <p className="text-muted">주소를 확인하거나 시작 화면으로 돌아가세요.</p>
      <Link
        href="/"
        className="inline-flex min-h-12 items-center rounded bg-accent px-5 py-3 font-semibold text-inverse hover:bg-accent-hover"
      >
        시작 화면
      </Link>
    </section>
  );
}
