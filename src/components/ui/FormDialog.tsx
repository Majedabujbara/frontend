import { useId, type ReactNode, type SubmitEvent } from "react";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

/**
 * Dialog wrapping a form. Native constraint validation (required, lengths) runs
 * before submit unless `noValidate` is set (the caller validates and shows the
 * messages itself); the backend's per-field messages are rendered by the fields.
 *
 * When `fieldNames` is given and every per-field error belongs to one of those
 * fields, the top alert is hidden: the messages already appear under the fields.
 */
export function FormDialog({
                             title,
                             submitLabel,
                             pending,
                             error,
                             onSubmit,
                             onClose,
                             submitDisabled = false,
                             noValidate = false,
                             fieldNames,
                              footerExtra,
                             children,
                           }: {
  title: string;
  submitLabel: string;
  pending: boolean;
  error: unknown;
  onSubmit: () => void;
  onClose: () => void;
  submitDisabled?: boolean;
  noValidate?: boolean;
  fieldNames?: readonly string[];
  footerExtra?: ReactNode;
  children: ReactNode;
}) {
  const formId = useId();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  const perField = Object.keys(fieldErrors(error));
  const shownUnderFields =
      fieldNames != null && perField.length > 0 && perField.every((name) => fieldNames.includes(name));

  return (
      <Dialog
          title={title}
          onClose={onClose}
          dismissible={!pending}
          footer={
            <>
              {footerExtra}
              <Button variant="secondary" onClick={onClose} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" form={formId} disabled={pending || submitDisabled}>
                {pending ? "Saving…" : submitLabel}
              </Button>
            </>
          }
      >
        <form id={formId} onSubmit={handleSubmit} noValidate={noValidate} className="flex flex-col gap-4">
          {error != null && !shownUnderFields && <Alert>{errorMessage(error)}</Alert>}
          {children}
        </form>
      </Dialog>
  );
}
