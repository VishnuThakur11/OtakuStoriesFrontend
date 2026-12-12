'use client';

import { useEffect, useId, useRef } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirmation modal built on native <dialog> and showModal().
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const result = dialog.returnValue;
    dialog.returnValue = '';
    if (result === 'confirm') {
      onConfirm();
    } else {
      onCancel();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={handleClose}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="m-auto w-[min(92vw,420px)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-[var(--text-primary)] shadow-2xl"
    >
      <h1 id={titleId} className="text-lg font-semibold tracking-tight">
        {title}
      </h1>
      <p id={descId} className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
        {description}
      </p>
      <form method="dialog" className="mt-6 flex justify-end gap-3">
        <button
          type="submit"
          value="cancel"
          autoFocus
          className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
        >
          {cancelLabel}
        </button>
        <button
          type="submit"
          value="confirm"
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-90 cursor-pointer ${
            destructive ? 'bg-red-600 text-white' : 'gold-button-gradient'
          }`}
        >
          {confirmLabel}
        </button>
      </form>
    </dialog>
  );
}
