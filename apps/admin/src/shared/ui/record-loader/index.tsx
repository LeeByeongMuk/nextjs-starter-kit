import { Button, Dialog } from '@frontend-kit/ui';
import { isApiMode } from '@shared/api/admin';
import { type ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router';

interface RecordProps<Item> {
  id?: string | null;
  local?: Item;
  load: (id: string, signal: AbortSignal) => Promise<Item | undefined>;
  children: (record?: Item) => ReactNode;
  onClose?: () => void;
  listUrl?: string;
}

/** 목록의 현재 페이지에 없는 항목도 상세 주소에서 바로 조회한다. */
export function RecordLoader<Item>(props: RecordProps<Item>) {
  if (!isApiMode() || props.id == null) return props.children(props.local);
  return <FetchRecord key={props.id} {...props} id={props.id} />;
}

function FetchRecord<Item>({
  id,
  load,
  children,
  onClose,
  listUrl,
}: RecordProps<Item> & { id: string }) {
  const [result, setResult] = useState<{ item?: Item } | 'failed'>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void load(id, signal).then(
      item => {
        if (!signal.aborted) setResult({ item });
      },
      () => {
        if (!signal.aborted) setResult('failed');
      }
    );
    return () => controller.abort();
  }, [id, load, attempt]);

  if (result && result !== 'failed') return children(result.item);
  const failed = result === 'failed';
  const message = failed
    ? '상세 정보를 불러오지 못했습니다'
    : '상세 정보를 불러오는 중입니다.';
  const actions = (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      {failed && (
        <Button
          onClick={() => {
            setResult(undefined);
            setAttempt(value => value + 1);
          }}
        >
          다시 시도
        </Button>
      )}
      {onClose && (
        <Button variant="secondary" onClick={onClose}>
          닫기
        </Button>
      )}
      {listUrl && (
        <Link
          to={listUrl}
          replace
          className="inline-flex min-h-11 items-center text-accent underline underline-offset-4"
        >
          목록으로 돌아가기
        </Link>
      )}
    </div>
  );
  return onClose ? (
    <Dialog open onClose={onClose} title={message}>
      {actions}
    </Dialog>
  ) : (
    <div>
      <h1 tabIndex={-1} className="text-2xl font-bold">
        {message}
      </h1>
      {actions}
    </div>
  );
}
