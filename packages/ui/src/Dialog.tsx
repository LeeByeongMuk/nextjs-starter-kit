'use client';

import {
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
} from 'react';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  role?: 'alertdialog';
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/** 배경 조작을 막는 모달 대화상자 — Esc로 닫을 수 있고, 닫히면 브라우저가 열기 전의 초점으로 되돌린다 */
export default function Dialog({
  open,
  onClose,
  title,
  description,
  role,
  initialFocusRef,
  children,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      initialFocusRef?.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialFocusRef]);

  return (
    <dialog
      ref={dialogRef}
      role={role}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={event => {
        if (event.target !== event.currentTarget || !open) return;
        // Esc 직후 다시 열 수 있도록 브라우저의 지연된 close보다 먼저 상위 상태를 갱신한다.
        event.preventDefault();
        onClose();
      }}
      onClose={event => {
        if (
          event.target === event.currentTarget &&
          open &&
          !event.currentTarget.open
        )
          onClose();
      }}
      className="m-auto w-[calc(100%-2.5rem)] max-w-md overscroll-contain rounded border border-line bg-surface p-6 text-ink backdrop:bg-paper/85"
    >
      <h2 id={titleId} className="text-lg font-semibold text-balance">
        {title}
      </h2>
      {description && (
        <p id={descriptionId} className="mt-2 text-sm text-muted">
          {description}
        </p>
      )}
      {children}
    </dialog>
  );
}
