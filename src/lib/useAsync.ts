import { useCallback, useEffect, useRef, useState, type DependencyList } from "react";

export type AsyncState<T> =
  | { status: "loading" }
  | { status: "error"; error: unknown }
  | { status: "success"; data: T };

/**
 * Runs `load` on mount and whenever `deps` change, aborting the previous run.
 * `reload()` re-runs it on demand (e.g. after a mutation) and keeps showing the
 * current data until the fresh result arrives, so lists don't flash a spinner.
 */
export function useAsync<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: DependencyList,
): AsyncState<T> & { reload: () => void } {
  const [state, setState] = useState<AsyncState<T>>({ status: "loading" });
  const [version, setVersion] = useState(0);
  const lastVersion = useRef(version);

  useEffect(() => {
    const isReload = lastVersion.current !== version;
    lastVersion.current = version;

    const controller = new AbortController();
    if (!isReload) setState({ status: "loading" });
    load(controller.signal).then(
      (data) => !controller.signal.aborted && setState({ status: "success", data }),
      (error: unknown) => !controller.signal.aborted && setState({ status: "error", error }),
    );
    return () => controller.abort();
    // `load` is intentionally excluded: callers declare its inputs via `deps`.
  }, [...deps, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}
