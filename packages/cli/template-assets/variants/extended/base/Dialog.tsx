'use client';

import { AlertDialog } from '@base-ui/react/alert-dialog';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { type ReactNode, type RefObject, useLayoutEffect } from 'react';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  role?: 'alertdialog';
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

function labelFocusGuards(popup: HTMLDivElement | null) {
  if (!popup) return;
  // Base UI는 WebKit에서만 레이아웃을 마친 뒤 VoiceOver용 버튼 역할을 부여한다.
  queueMicrotask(() => {
    const guard =
      '[data-base-ui-focus-guard][role="button"]:not([aria-label]):not([aria-labelledby])';
    const before = popup.previousElementSibling;
    const after = popup.nextElementSibling;
    if (before?.matches(guard))
      before.setAttribute('aria-label', '대화상자 마지막 항목으로 이동');
    if (after?.matches(guard))
      after.setAttribute('aria-label', '대화상자 첫 항목으로 이동');
  });
}

/** 일반 대화상자와 확인 대화상자의 키보드 초점을 관리한다. */
export default function Dialog({
  open,
  onClose,
  title,
  description,
  role,
  initialFocusRef,
  children,
}: DialogProps) {
  const confirm = role === 'alertdialog';
  const Root = confirm ? AlertDialog.Root : BaseDialog.Root;
  useLayoutEffect(() => {
    if (!open || confirm) return;
    const opener = document.activeElement;
    return () => {
      // 주소로 연 상세 화면은 닫을 때 목록 행에 초점을 먼저 둔다.
      queueMicrotask(() => {
        if (
          document.activeElement === document.body &&
          opener instanceof HTMLElement &&
          opener.isConnected
        )
          opener.focus({ preventScroll: true });
      });
    };
  }, [open, confirm]);

  return (
    <Root
      open={open}
      disablePointerDismissal
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-50 bg-paper/85" />
        <BaseDialog.Popup
          ref={labelFocusGuards}
          aria-modal="true"
          initialFocus={initialFocusRef}
          finalFocus={confirm}
          className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2.5rem)] w-[calc(100%-2.5rem)] max-w-md -translate-1/2 overflow-auto overscroll-contain rounded border border-line bg-surface p-6 text-ink"
        >
          <BaseDialog.Title className="text-lg font-semibold text-balance">
            {title}
          </BaseDialog.Title>
          {description && (
            <BaseDialog.Description className="mt-2 text-sm text-muted">
              {description}
            </BaseDialog.Description>
          )}
          {children}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </Root>
  );
}
