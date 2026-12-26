import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface PageProps {
  page: number;
  pages: number;
  more: boolean;
  disabled?: boolean;
  setPage: (page: number) => void;
}

const stepClass =
  'inline-grid size-11 place-items-center rounded text-muted enabled:hover:bg-accent-soft enabled:hover:text-accent disabled:cursor-default disabled:opacity-45';

export default function PageControls({
  page,
  pages,
  more,
  disabled,
  setPage,
}: PageProps) {
  const button = useRef<HTMLButtonElement>(null);
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const mobileStart = Math.max(1, Math.min(page - 1, pages - 2));

  useEffect(() => {
    if (disabled || !button.current || !window.IntersectionObserver) return;
    let active = true;
    const observer = new IntersectionObserver(entries => {
      if (
        active &&
        !document.querySelector('dialog[open]') &&
        entries.some(entry => entry.isIntersecting)
      ) {
        active = false;
        observer.disconnect();
        setPage(page + 1);
      }
    });
    observer.observe(button.current);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [more, page, setPage, disabled]);

  if (more) {
    return page < pages ? (
      <button
        type="button"
        ref={button}
        disabled={disabled}
        onClick={() => setPage(page + 1)}
        className="inline-flex min-h-11 items-center gap-2 rounded px-4 font-semibold text-accent hover:bg-accent-soft"
      >
        더 불러오기 <ChevronDown size={16} aria-hidden />
      </button>
    ) : (
      <span className="text-sm text-muted">모두 불러왔습니다.</span>
    );
  }

  return (
    <nav
      aria-label="페이지 이동"
      className="flex items-center gap-0.5 tabular-nums"
    >
      <button
        type="button"
        aria-label="이전 페이지"
        className={stepClass}
        onClick={() => setPage(page - 1)}
        disabled={page === 1}
      >
        <ChevronLeft size={18} aria-hidden />
      </button>
      {Array.from(
        { length: Math.min(5, pages) },
        (_, index) => start + index
      ).map(number => (
        <button
          key={number}
          type="button"
          aria-label={number + '페이지'}
          aria-current={number === page ? 'page' : undefined}
          className={`size-11 rounded text-sm font-semibold ${number < mobileStart || number > mobileStart + 2 ? 'hidden sm:block' : ''} ${number === page ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-accent-soft hover:text-accent'}`}
          onClick={() => setPage(number)}
        >
          {number}
        </button>
      ))}
      <button
        type="button"
        aria-label="다음 페이지"
        className={stepClass}
        onClick={() => setPage(page + 1)}
        disabled={page === pages}
      >
        <ChevronRight size={18} aria-hidden />
      </button>
    </nav>
  );
}
