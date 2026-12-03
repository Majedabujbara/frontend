import { useSearchParams } from "react-router-dom";

/**
 * The record a page shows in its details dialog, kept in the URL (?view=<id>)
 * so details can be linked to from other pages.
 */
export function useViewParam() {
  const [params, setParams] = useSearchParams();

  function update(id: number | null) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (id == null) next.delete("view");
      else next.set("view", String(id));
      return next;
    });
  }

  return {
    /** Raw value; validate with parseRouteId before using it as an id. */
    viewId: params.get("view"),
    open: (id: number) => update(id),
    close: () => update(null),
  };
}
