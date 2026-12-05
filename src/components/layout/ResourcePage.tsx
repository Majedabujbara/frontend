import type { ReactNode } from "react";
import { AsyncView } from "@/components/ui/AsyncView";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { ResourceTable, type ResourceTableProps } from "./ResourceTable";
import type { AsyncState } from "@/lib/useAsync";

export interface PrimaryAction {
  label: string;
  onClick: () => void;
}

export function ResourcePage<T extends object>({
                                                 title,
                                                 description,
                                                 primaryAction,
                                                 list,
                                                 onRetry,
                                                 table,
                                                 children,
                                               }: {
  title: string;
  description?: string;
  primaryAction?: PrimaryAction;
  list: AsyncState<T[]>;
  onRetry: () => void;
  table: Omit<ResourceTableProps<T>, "rows">;
  children?: ReactNode;
}) {
  return (
      <>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <PageHeader title={title} description={description} />

          {primaryAction && (
              <Button type="button" onClick={primaryAction.onClick}>
                {primaryAction.label}
              </Button>
          )}
        </div>

        <AsyncView state={list} onRetry={onRetry}>
          {(rows) => <ResourceTable rows={rows} {...table} />}
        </AsyncView>

        {children}
      </>
  );
}