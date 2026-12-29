'use client';

import MuiDialog from '@mui/material/Dialog';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { type ReactNode, type RefObject, useId } from 'react';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  role?: 'alertdialog';
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/** 배경 조작을 막고 Esc로 닫으면 열기 전의 초점으로 되돌린다. */
export default function Dialog({
  open,
  onClose,
  title,
  description,
  role,
  initialFocusRef,
  children,
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  if (!open) return null;

  return (
    <MuiDialog
      open
      role={role}
      transitionDuration={0}
      onClose={(_, reason) => {
        if (reason === 'escapeKeyDown') onClose();
      }}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      slotProps={{
        transition: {
          onEnter: node => {
            const target =
              initialFocusRef?.current ??
              node.querySelector<HTMLElement>('input:enabled, button:enabled');
            target?.focus();
          },
        },
        backdrop: { className: 'bg-paper/85' },
        paper: {
          elevation: 0,
          className:
            'm-5 max-h-[calc(100dvh-2.5rem)] w-[calc(100%-2.5rem)] max-w-md overscroll-contain rounded border border-line bg-surface p-6 text-ink',
        },
      }}
    >
      <DialogTitle
        id={titleId}
        className="p-0 text-lg font-semibold text-balance"
      >
        {title}
      </DialogTitle>
      {description && (
        <DialogContentText
          id={descriptionId}
          className="mt-2 text-sm text-muted"
        >
          {description}
        </DialogContentText>
      )}
      {children}
    </MuiDialog>
  );
}
