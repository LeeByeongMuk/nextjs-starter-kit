'use client';

import { Modal } from 'antd';
import {
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useId,
  useLayoutEffect,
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

// 문서 마지막 포털에서 브라우저 주소창으로 이동하면 Modal의 focusin 처리가 실행되지 않는다.
function cycleFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'Tab' || event.defaultPrevented) return;
  const target = event.target;
  if (!(target instanceof HTMLElement) || !event.currentTarget.contains(target))
    return;
  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, [tabindex], [contenteditable]'
    )
  ).filter(
    element =>
      element.tabIndex >= 0 &&
      !element.matches(':disabled') &&
      !element.closest('[inert]') &&
      element.getClientRects().length > 0 &&
      getComputedStyle(element).visibility === 'visible'
  );
  const first = controls.at(0);
  const last = controls.at(-1);
  if (controls.includes(target) && target !== (event.shiftKey ? first : last))
    return;
  event.preventDefault();
  (event.shiftKey ? last : first)?.focus();
}

/** 확인 대화상자는 취소 버튼에, 닫을 때는 열기 전 요소에 초점을 둔다. */
export default function Dialog({
  open,
  onClose,
  title,
  description,
  role,
  initialFocusRef,
  children,
}: DialogProps) {
  const descriptionId = useId();
  useLayoutEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  return (
    <Modal
      open
      centered
      closable={false}
      mask={{ closable: false }}
      focusable={{ trap: true, focusTriggerAfterClose: false }}
      wrapProps={{ onKeyDown: cycleFocus }}
      afterOpenChange={visible => {
        const target = initialFocusRef?.current;
        if (!visible || !target) return;
        const panel = target.closest('[role="alertdialog"], [role="dialog"]');
        const active = document.activeElement;
        // 열림 콜백보다 먼저 Tab으로 옮긴 초점을 유지한다.
        if (active === panel || !panel?.contains(active)) target.focus();
      }}
      onCancel={onClose}
      transitionName=""
      maskTransitionName=""
      footer={null}
      width="min(28rem, calc(100% - 2.5rem))"
      title={<h2 className="text-lg font-semibold text-balance">{title}</h2>}
      panelRef={panel => {
        if (!panel) return;
        // Ant Design의 Modal은 패널 role과 설명 연결 속성을 직접 받지 않는다.
        panel.setAttribute('role', role ?? 'dialog');
        if (description) panel.setAttribute('aria-describedby', descriptionId);
        else panel.removeAttribute('aria-describedby');
      }}
      classNames={{
        mask: 'bg-paper/85',
        header: 'mb-0 bg-surface',
        title: 'text-ink',
        container:
          'rounded border border-line bg-surface p-6 text-ink shadow-none',
        body: 'text-base text-ink',
      }}
    >
      {description && (
        <p id={descriptionId} className="mt-2 text-sm text-muted">
          {description}
        </p>
      )}
      {children}
    </Modal>
  );
}
