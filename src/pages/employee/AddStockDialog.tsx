import { useState } from "react";
import { ApiError } from "@/api/http";
import { inventoryApi, type StockRecord } from "@/api/inventory";
import type { Item } from "@/api/items";
import { SelectField, TextField } from "@/components/ui/Field";
import { FormDialog } from "@/components/ui/FormDialog";
import { fieldErrors } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { useMutation } from "@/lib/useMutation";

const MIN_QUANTITY = 1;
const MAX_QUANTITY = 10000;

export function AddStockDialog({
                                 items,
                                 onClose,
                                 onAdded,
                                 onStale,
                               }: {
  items: Item[];
  onClose: () => void;
  onAdded: (record: StockRecord) => void;
  onStale: () => void;
}) {
  const [catalogItemId, setCatalogItemId] = useState("");
  const [initialQuantity, setInitialQuantity] = useState("");
  const add = useMutation(inventoryApi.add);
  const errors = fieldErrors(add.error);

  const parsedQty = Number(initialQuantity);
  const validQty =
      /^\d+$/.test(initialQuantity) &&
      Number.isInteger(parsedQty) &&
      parsedQty >= MIN_QUANTITY &&
      parsedQty <= MAX_QUANTITY;
  const canSubmit = catalogItemId !== "" && validQty;

  function handleQuantityChange(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 5);
    if (digits === "") {
      setInitialQuantity("");
      return;
    }
    const num = Number(digits);
    setInitialQuantity(String(Math.min(num, MAX_QUANTITY)));
  }

  async function handleSubmit() {
    if (!canSubmit) return;
    try {
      const record = await add.run({
        catalogItemId: Number(catalogItemId),
        initialQuantity: parsedQty,
      });
      onAdded(record);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) onStale();
    }
  }

  return (
      <FormDialog
          title="Add product to inventory"
          submitLabel="Add product"
          pending={add.pending}
          submitDisabled={!canSubmit}
          error={add.error}
          onSubmit={() => void handleSubmit()}
          onClose={onClose}
      >
        <SelectField
            label="Product"
            hint="Only active products that aren't in your inventory yet."
            error={errors.catalogItemId ?? errors.itemId}
            value={catalogItemId}
            onChange={(event) => setCatalogItemId(event.target.value)}
            required
        >
          <option value="" disabled>
            Choose a product
          </option>
          {items.map((item) => (
              <option key={item.itemId} value={item.itemId}>
                {item.name} · {formatPrice(item.price)}
              </option>
          ))}
        </SelectField>

        <TextField
            label="Initial quantity"
            hint={`Whole number between ${MIN_QUANTITY} and ${MAX_QUANTITY}.`}
            error={
                errors.initialQuantity ??
                (initialQuantity !== "" && !validQty
                    ? `Quantity must be a whole number from ${MIN_QUANTITY} to ${MAX_QUANTITY}.`
                    : undefined)
            }
            type="number"
            inputMode="numeric"
            min={MIN_QUANTITY}
            max={MAX_QUANTITY}
            step={1}
            value={initialQuantity}
            onChange={(event) => handleQuantityChange(event.target.value)}
            placeholder="20"
            required
        />
      </FormDialog>
  );
}