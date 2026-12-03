import { useCallback, useState } from "react";

/**
 * Tracks one write operation (create/update/delete).
 * `run` resolves with the result, or rejects after storing the error for display.
 */
export function useMutation<Args extends unknown[], Result>(mutate: (...args: Args) => Promise<Result>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const run = useCallback(
    async (...args: Args): Promise<Result> => {
      setPending(true);
      setError(null);
      try {
        return await mutate(...args);
      } catch (err) {
        setError(err);
        throw err;
      } finally {
        setPending(false);
      }
    },
    [mutate],
  );

  const reset = useCallback(() => setError(null), []);

  return { run, pending, error, reset };
}
