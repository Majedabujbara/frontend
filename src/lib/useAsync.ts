import { useCallback, useEffect, useState, type DependencyList } from "react";

export type AsyncState<T> =
    | { status: "loading" }
    | { status: "error"; error: unknown }
    | { status: "success"; data: T };

/**
 * Runs `load` on mount and whenever `deps` change, aborting the previous run.
 *
 * - When `deps` change, the hook reports "loading" immediately (never the
 *   previous inputs' result).
 * - `reload()` re-runs it on demand (e.g. after a mutation) and keeps showing the
 *   current data until the fresh result arrives, so views don't flash a spinner.
 */
export function useAsync<T>(
    load: (signal: AbortSignal) => Promise<T>,
    deps: DependencyList,
): AsyncState<T> & { reload: () => void } {
  const [result, setResult] = useState<{ deps: DependencyList; state: AsyncState<T> }>({
    deps,
    state: { status: "loading" },
  });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const settle = (state: AsyncState<T>) => !controller.signal.aborted && setResult({ deps, state });
    load(controller.signal).then(
        (data) => settle({ status: "success", data }),
        (error: unknown) => settle({ status: "error", error }),
    );
    return () => controller.abort();
    // `load` is intentionally excluded: callers declare its inputs via `deps`.
  }, [...deps, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const state: AsyncState<T> = sameDeps(result.deps, deps) ? result.state : { status: "loading" };
  return { ...state, reload };
}

/** Derive a view of an async value without losing its loading/error state. */
export function mapAsync<T, U>(state: AsyncState<T>, map: (data: T) => U): AsyncState<U> {
  return state.status === "success" ? { status: "success", data: map(state.data) } : state;
}

function sameDeps(a: DependencyList, b: DependencyList): boolean {
  return a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
}