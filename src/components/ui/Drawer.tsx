import { useEffect, useId, useRef, type ReactNode } from "react";
import { useBackdropClose } from "@/lib/useBackdropClose";

/**
 * Side panel on the right, the same native-<dialog> pattern as `Dialog`
 * (focus trap, Escape, top layer). Full width on mobile, `max-w-md` from `sm`.
 * Mount it only while open: `{isOpen && <Drawer …/>}`.
 */
export function Drawer({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const backdrop = useBackdropClose(onClose);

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
        onClose();
      }}
      {...backdrop}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-none border-l border-line bg-white p-0 text-ink shadow-xl backdrop:bg-ink/40 sm:max-w-md"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id={titleId} className="font-display text-lg font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md px-2 text-xl leading-none text-muted hover:bg-sand hover:text-ink"
          >
            ×
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-line bg-field px-5 py-4">{footer}</div>}
      </div>
    </dialog>
  );
}
