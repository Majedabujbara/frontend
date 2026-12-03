import { cafeteriasApi } from "@/api/cafeterias";
import { itemsApi } from "@/api/items";
import { AsyncView } from "@/components/ui/AsyncView";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatPrice } from "@/lib/format";
import { useAsync } from "@/lib/useAsync";

export function CustomerHomePage() {
  const cafeterias = useAsync((signal) => cafeteriasApi.list(signal), []);
  const items = useAsync((signal) => itemsApi.list(signal), []);

  return (
    <>
      <PageHeader title="Campus dining" description="Cafeterias and what's on the menu." />

      <section className="mb-10">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Cafeterias</h2>
        <AsyncView state={cafeterias} onRetry={cafeterias.reload}>
          {(rows) => (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((c) => (
                <li key={c.cafeteriaId} className="rounded-xl border border-line bg-white p-5">
                  <p className="font-medium">{c.name}</p>
                  <p className="mt-1 text-sm text-muted">{c.phone}</p>
                </li>
              ))}
            </ul>
          )}
        </AsyncView>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Menu</h2>
        <AsyncView state={items} onRetry={items.reload}>
          {(rows) => (
            <ul className="max-w-lg divide-y divide-line rounded-xl border border-line bg-white">
              {rows.map((item) => (
                <li key={item.itemId} className="flex justify-between px-5 py-3 text-sm">
                  <span>{item.name}</span>
                  <span className="tabular-nums">{formatPrice(item.price)}</span>
                </li>
              ))}
            </ul>
          )}
        </AsyncView>
      </section>
    </>
  );
}
