import type { ReactNode } from "react";
import { errorMessage } from "@/lib/errors";
import { useMutation } from "@/lib/useMutation";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

/**
 * Confirmation before an action. Stays open and shows the error if the action fails.
 * `confirmVariant` defaults to "danger"; use "primary" for non-destructive actions.
 */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  confirmVariant = "danger",
  onConfirm,
  onClose,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  confirmVariant?: "danger" | "primary";
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}) {
  const action = useMutation(onConfirm);

  return (
    <Dialog
      title={title}
      onClose={onClose}
      dismissible={!action.pending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={action.pending}>
            Cancel
          </Button>
          <Button variant={confirmVariant} onClick={() => action.run().catch(() => undefined)} disabled={action.pending}>
            {action.pending ? "Working…" : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        {action.error != null && <Alert>{errorMessage(action.error)}</Alert>}
        {children}
      </div>
    </Dialog>
  );
}
