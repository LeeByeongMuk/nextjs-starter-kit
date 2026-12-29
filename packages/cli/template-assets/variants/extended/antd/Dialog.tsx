'use client';

import { Modal } from 'antd';
import {
  type CompositionEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useId,
  useLayoutEffect,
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

// 문서 마지막 포털에서 브라우저 주소창으로 이동하면 Modal의 focusin 처리가 실행되지 않는다.
function cycleFocus(event: KeyboardEvent<HTMLDivElement>, target: HTMLElement) {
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
  const ignoreEscapeUntil = useRef(0);
  const interacted = useRef(false);
  useLayoutEffect(() => {
    if (!open) return;
    ignoreEscapeUntil.current = 0;
    interacted.current = false;
    const previous = document.activeElement;
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [open]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target;
    if (
      !(target instanceof HTMLElement) ||
      !event.currentTarget.contains(target)
    )
      return;
    interacted.current = true;
    if (event.key === 'Tab' && !event.defaultPrevented)
      cycleFocus(event, target);
    if (event.key !== 'Escape') return;

    // Ant Design의 전역 IME 보호 시간이 다음 창의 Esc까지 막으므로 현재 창에만 적용한다.
    event.stopPropagation();
    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.timeStamp < ignoreEscapeUntil.current
    )
      return;
    event.preventDefault();
    onClose();
  }

  if (!open) return null;
  return (
    <Modal
      open
      centered
      closable={false}
      mask={{ closable: false }}
      focusable={{ trap: true, focusTriggerAfterClose: false }}
      wrapProps={{
        onKeyDown: handleKeyDown,
        onPointerDown: () => {
          interacted.current = true;
        },
        onCompositionEnd: (event: CompositionEvent<HTMLDivElement>) => {
          if (
            event.target instanceof Node &&
            event.currentTarget.contains(event.target)
          )
            ignoreEscapeUntil.current = event.timeStamp + 200;
        },
      }}
      afterOpenChange={visible => {
        // Modal의 첫 요소 자동 초점과 사용자가 먼저 옮긴 초점을 구분한다.
        if (visible && !interacted.current) initialFocusRef?.current?.focus();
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
