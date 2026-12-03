import { roleLabels } from "@/app/navigation";
import { useCurrentUser } from "@/auth/AuthContext";
import { PageHeader } from "@/components/ui/PageHeader";

// Next: edit name/phone via usersApi.updateMe (then auth.reloadUser()) and usersApi.changePassword.
export function ProfilePage() {
  const user = useCurrentUser();
  const rows: [string, string][] = [
    ["Full name", user.fullName],
    ["Email", user.email],
    ["Phone", user.phone],
    ["Role", roleLabels[user.role]],
  ];

  return (
    <>
      <PageHeader title="Profile" />
      <dl className="max-w-lg divide-y divide-line rounded-xl border border-line bg-white">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-3 gap-4 px-5 py-3 text-sm">
            <dt className="text-muted">{label}</dt>
            <dd className="col-span-2">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
