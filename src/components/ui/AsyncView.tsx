import type { ReactNode } from "react";
import { errorMessage } from "@/lib/errors";
import type { AsyncState } from "@/lib/useAsync";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { Spinner } from "./Spinner";

/** Renders the loading / error / success branches of a useAsync() result. */
export function AsyncView<T>({
  state,
  onRetry,
  children,
}: {
  state: AsyncState<T>;
  onRetry?: () => void;
  children: (data: T) => ReactNode;
}) {
  if (state.status === "loading") return <Spinner />;
  if (state.status === "error") {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert>{errorMessage(state.error)}</Alert>
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    );
  }
  return <>{children(state.data)}</>;
}
