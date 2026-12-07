import { useState } from "react";
import { ApiError } from "@/api/http";
import { inventoryApi, type StockRecord } from "@/api/inventory";
import { TextField } from "@/components/ui/Field";
import { FormDialog } from "@/components/ui/FormDialog";
import { fieldErrors } from "@/lib/errors";
import { useMutation } from "@/lib/useMutation";

/** Adds a positive quantity to an existing stock record (never replaces or lowers it). */
export function ReplenishDialog({
  stock,
  onClose,
  onReplenished,
  onStale,
}: {
  stock: StockRecord;
  onClose: () => void;
  onReplenished: (record: StockRecord) => void;
  /** The row is out of date (e.g. the item was just removed from the catalog); reload the list. */
  onStale: () => void;
}) {
  const [quantity, setQuantity] = useState("");
  const replenish = useMutation((added: number) => inventoryApi.replenish(stock.stockId, { quantity: added }));
  const errors = fieldErrors(replenish.error);

  const added = Number(quantity);
  const validAmount = quantity !== "" && Number.isInteger(added) && added > 0;

  async function handleSubmit() {
    try {
      onReplenished(await replenish.run(added));
    } catch (error) {
      // FormDialog shows the message. A business-rule rejection (not a field error)
      // means this row changed on the server, so refresh the table behind the dialog.
      if (error instanceof ApiError && [400, 404, 409].includes(error.status) && !error.fieldErrors.quantity) {
        onStale();
      }
    }
  }

  return (
    <FormDialog
      title={`Replenish ${stock.itemName}`}
      submitLabel={validAmount ? `Add ${added}` : "Replenish"}
      pending={replenish.pending}
      error={replenish.error}
      onSubmit={() => void handleSubmit()}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-field px-4 py-3">
          <p className="text-xs font-semibold tracking-wider text-muted uppercase">Current</p>
          <p className="mt-1 text-xl font-semibold">{stock.quantity}</p>
        </div>
        <div className="rounded-xl bg-field px-4 py-3">
          <p className="text-xs font-semibold tracking-wider text-muted uppercase">After</p>
          <p className={`mt-1 text-xl font-semibold ${validAmount ? "text-emerald-700" : "text-muted"}`}>
            {validAmount ? stock.quantity + added : "—"}
          </p>
        </div>
      </div>

      <TextField
        label="Quantity to add"
        hint="Added to the current stock. It never replaces or lowers it."
        error={errors.quantity}
        type="number"
        inputMode="numeric"
        min={1}
        step={1}
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
        placeholder="10"
        required
      />
    </FormDialog>
  );
}
