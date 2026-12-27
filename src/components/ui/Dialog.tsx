import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * Modal built on the native <dialog> element (focus trapping, Escape, top layer).
 * Mount it only while open: `{isOpen && <Dialog …/>}` so its state resets each time.
 *
 * Clicking the dimmed backdrop or pressing Escape calls `onClose`, unless
 * `dismissible` is false (e.g. while a save or delete is in progress).
 */
export function Dialog({
  title,
  onClose,
  children,
  footer,
  dismissible = true,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  dismissible?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  /** True when the current mouse press started on the backdrop (not inside the box). */
  const pressStartedOnBackdrop = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
      // The box's content fills the <dialog>, so an event whose target is the
      // <dialog> itself happened on the backdrop. Require both press and release
      // there so a text selection dragged out of the box does not close it.
      onMouseDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        const onBackdrop = pressStartedOnBackdrop.current && event.target === event.currentTarget;
        pressStartedOnBackdrop.current = false;
        if (onBackdrop && dismissible) onClose();
      }}
      className="m-auto w-full max-w-lg rounded-2xl border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-ink/40"
    >
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <h2 id={titleId} className="font-display text-lg font-semibold">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line text-xl leading-none text-muted transition-colors hover:bg-field hover:text-ink"
        >
          ×
        </button>
      </div>
      <div className="px-6 py-5">{children}</div>
      {footer && <div className="flex justify-end gap-3 border-t border-line px-6 py-4">{footer}</div>}
    </dialog>
  );
}
