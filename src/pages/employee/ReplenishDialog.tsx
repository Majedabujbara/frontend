import { useState } from "react";
import { ApiError } from "@/api/http";
import { inventoryApi, type StockRecord } from "@/api/inventory";
import { TextField } from "@/components/ui/Field";
import { FormDialog } from "@/components/ui/FormDialog";
import { fieldErrors } from "@/lib/errors";
import { useMutation } from "@/lib/useMutation";

const MIN_QUANTITY = 1;
const MAX_TOTAL_QUANTITY = 10000;

export function ReplenishDialog({
                                  stock,
                                  onClose,
                                  onReplenished,
                                  onStale,
                                }: {
  stock: StockRecord;
  onClose: () => void;
  onReplenished: (record: StockRecord) => void;
  onStale: () => void;
}) {
  const [quantity, setQuantity] = useState("");
  const replenish = useMutation((added: number) =>
      inventoryApi.replenish(stock.stockId, { quantity: added }),
  );
  const errors = fieldErrors(replenish.error);

  const remainingCapacity = Math.max(0, MAX_TOTAL_QUANTITY - stock.quantity);
  const isAtMax = remainingCapacity === 0;

  const added = Number(quantity);
  const validAmount =
      !isAtMax &&
      /^\d+$/.test(quantity) &&
      Number.isInteger(added) &&
      added >= MIN_QUANTITY &&
      added <= remainingCapacity;

  function handleQuantityChange(raw: string) {
    if (isAtMax) {
      setQuantity("");
      return;
    }
    const digits = raw.replace(/\D/g, "").slice(0, 5);
    if (digits === "") {
      setQuantity("");
      return;
    }
    const num = Number(digits);
    setQuantity(String(Math.min(num, remainingCapacity)));
  }

  async function handleSubmit() {
    if (!validAmount) return;
    try {
      onReplenished(await replenish.run(added));
    } catch (error) {
      if (
          error instanceof ApiError &&
          [400, 404, 409].includes(error.status) &&
          !error.fieldErrors.quantity
      ) {
        onStale();
      }
    }
  }

  return (
      <FormDialog
          title={`Replenish ${stock.itemName}`}
          submitLabel={validAmount ? `Add ${added}` : "Replenish"}
          pending={replenish.pending}
          submitDisabled={!validAmount}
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
            <p
                className={`mt-1 text-xl font-semibold ${validAmount ? "text-emerald-700" : "text-muted"}`}
            >
              {validAmount ? stock.quantity + added : "—"}
            </p>
          </div>
        </div>

        <TextField
            label="Quantity to add"
            hint={
              isAtMax
                  ? `Maximum stock limit (${MAX_TOTAL_QUANTITY}) reached.`
                  : `Whole number (${MIN_QUANTITY}–${remainingCapacity} remaining up to ${MAX_TOTAL_QUANTITY}).`
            }
            error={
                errors.quantity ??
                (quantity !== "" && !validAmount
                    ? `Quantity must be a whole number from ${MIN_QUANTITY} to ${remainingCapacity}.`
                    : undefined)
            }
            type="number"
            inputMode="numeric"
            min={MIN_QUANTITY}
            max={remainingCapacity}
            step={1}
            disabled={isAtMax}
            value={quantity}
            onChange={(event) => handleQuantityChange(event.target.value)}
            placeholder="10"
            required
        />
      </FormDialog>
  );
}