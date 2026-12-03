import type { ReactNode } from "react";
import { AsyncView } from "@/components/ui/AsyncView";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import type { AsyncState } from "@/lib/useAsync";
import type { Action } from "./resource";
import { ResourceTable, type ResourceTableProps } from "./ResourceTable";

/**
 * A resource screen: header, the list (with loading/error states) and the
 * page's dialogs, passed as children. All data and handlers come from the page.
 */
export function ResourcePage<T>({
  title,
  description,
  primaryAction,
  list,
  onRetry,
  table,
  children,
}: {
  title: string;
  description: string;
  primaryAction?: Action;
  list: AsyncState<T[]>;
  onRetry: () => void;
  table: Omit<ResourceTableProps<T>, "rows">;
  /** Dialogs (form, details, confirm) the page currently has open. */
  children?: ReactNode;
}) {
  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={primaryAction && <Button onClick={primaryAction.onClick}>{primaryAction.label}</Button>}
      />
      <AsyncView state={list} onRetry={onRetry}>
        {(rows) => <ResourceTable rows={rows} {...table} />}
      </AsyncView>
      {children}
    </>
  );
}
