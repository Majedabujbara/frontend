import type { ReactNode } from "react";
import { AsyncView } from "@/components/ui/AsyncView";
import { Button } from "@/components/ui/Button";
import { DetailList } from "@/components/ui/DetailList";
import { Dialog } from "@/components/ui/Dialog";
import type { AsyncState } from "@/lib/useAsync";
import type { Action, DetailItem } from "./resource";

/** Full view of one record: its #ID, label/value pairs, optional extra content, and actions. */
export function ResourceDetailsDialog<D>({
  title,
  record,
  recordId,
  onRetry,
  items,
  actions = () => [],
  children,
  onClose,
}: {
  title: string;
  record: AsyncState<D>;
  /** The backend identifier of the record; always shown first as "#ID". */
  recordId: (record: D) => number;
  onRetry?: () => void;
  items: (record: D) => readonly DetailItem[];
  actions?: (record: D) => readonly Action[];
  /** Extra sections below the details (e.g. related records). */
  children?: (record: D) => ReactNode;
  onClose: () => void;
}) {
  const recordActions = record.status === "success" ? actions(record.data) : [];

  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        recordActions.length > 0 &&
        recordActions.map((action) => (
          <Button key={action.label} variant={action.tone ?? "secondary"} onClick={action.onClick}>
            {action.label}
          </Button>
        ))
      }
    >
      <AsyncView state={record} onRetry={onRetry}>
        {(data) => (
          <div className="flex flex-col gap-6">
            <DetailList items={[{ label: "#ID", value: recordId(data) }, ...items(data)]} />
            {children?.(data)}
          </div>
        )}
      </AsyncView>
    </Dialog>
  );
}
