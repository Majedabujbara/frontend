import { Link } from "react-router-dom";
import { adminApi } from "@/api/admin";
import { cafeteriasApi } from "@/api/cafeterias";
import { itemsApi } from "@/api/items";
import { paths } from "@/app/paths";
import { AsyncView } from "@/components/ui/AsyncView";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAsync } from "@/lib/useAsync";

export function AdminOverviewPage() {
  const counts = useAsync(async (signal) => {
    const [cafeterias, employees, customers, items] = await Promise.all([
      cafeteriasApi.list(signal),
      adminApi.employees.list(signal),
      adminApi.customers.list(signal),
      itemsApi.list(signal),
    ]);
    return [
      { label: "Cafeterias", value: cafeterias.length, to: paths.admin.cafeterias },
      { label: "Employees", value: employees.length, to: paths.admin.employees },
      { label: "Customers", value: customers.length, to: paths.admin.customers },
      { label: "Active items", value: items.length, to: paths.admin.items },
    ];
  }, []);

  return (
    <>
      <PageHeader title="Overview" description="Campus dining at a glance." />
      <AsyncView state={counts} onRetry={counts.reload}>
        {(stats) => (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <Link
                key={stat.label}
                to={stat.to}
                className="rounded-xl border border-line bg-white p-5 transition-colors hover:border-brand"
              >
                <p className="text-sm text-muted">{stat.label}</p>
                <p className="mt-2 text-3xl font-semibold">{stat.value}</p>
              </Link>
            ))}
          </div>
        )}
      </AsyncView>
    </>
  );
}
