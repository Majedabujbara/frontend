import { useId, type ReactNode, type SubmitEvent } from "react";
import { errorMessage } from "@/lib/errors";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

/**
 * Dialog wrapping a form. Native constraint validation (required, lengths) runs
 * before submit; the backend's per-field messages are rendered by the fields themselves.
 */
export function FormDialog({
                             title,
                             submitLabel,
                             pending,
                             error,
                             onSubmit,
                             onClose,
                             submitDisabled = false,
                             children,
                           }: {
  title: string;
  submitLabel: string;
  pending: boolean;
  error: unknown;
  onSubmit: () => void;
  onClose: () => void;
  submitDisabled?: boolean;
  children: ReactNode;
}) {
  const formId = useId();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
      <Dialog
          title={title}
          onClose={onClose}
          footer={
            <>
              <Button variant="secondary" onClick={onClose} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" form={formId} disabled={pending || submitDisabled}>
                {pending ? "Saving…" : submitLabel}
              </Button>
            </>
          }
      >
        <form id={formId} onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error != null && <Alert>{errorMessage(error)}</Alert>}
          {children}
        </form>
      </Dialog>
  );
}