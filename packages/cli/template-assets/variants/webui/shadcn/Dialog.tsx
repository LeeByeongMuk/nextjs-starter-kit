'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { type ReactNode, type RefObject, useRef } from 'react';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  role?: 'alertdialog';
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/** 상위에서 열림 상태를 제어하고 Esc와 닫기 동작에 응답한다. */
export default function Dialog({
  open,
  onClose,
  title,
  description,
  role,
  initialFocusRef,
  children,
}: DialogProps) {
  const opener = useRef<Element | null>(null);

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          data-slot="dialog-overlay"
          className="fixed inset-0 z-50 bg-paper/85"
        />
        <DialogPrimitive.Content
          data-slot="dialog-content"
          role={role ?? 'dialog'}
          aria-modal="true"
          {...(!description && { 'aria-describedby': undefined })}
          onPointerDownOutside={event => event.preventDefault()}
          onOpenAutoFocus={event => {
            opener.current = document.activeElement;
            if (initialFocusRef?.current) {
              event.preventDefault();
              initialFocusRef.current.focus();
            }
          }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            // 라우트가 이미 새 대상에 초점을 두었다면 그대로 둔다.
            if (
              document.activeElement === document.body &&
              opener.current instanceof HTMLElement
            ) {
              opener.current.focus();
            }
          }}
          className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2.5rem)] w-[calc(100%-2.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded border border-input bg-surface p-6 text-foreground"
        >
          <DialogPrimitive.Title
            data-slot="dialog-title"
            className="text-lg font-semibold text-balance"
          >
            {title}
          </DialogPrimitive.Title>
          {description && (
            <DialogPrimitive.Description
              data-slot="dialog-description"
              className="mt-2 text-sm text-muted-foreground"
            >
              {description}
            </DialogPrimitive.Description>
          )}
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
