import { useState } from "react";
import { ApiError } from "@/api/http";
import { inventoryApi, type StockRecord } from "@/api/inventory";
import type { Item } from "@/api/items";
import { SelectField, TextField } from "@/components/ui/Field";
import { FormDialog } from "@/components/ui/FormDialog";
import { fieldErrors } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { useMutation } from "@/lib/useMutation";

/**
 * Adds an active catalog item to the employee's inventory with an initial quantity.
 * `items` must already exclude products this cafeteria stocks (available-items endpoint).
 */
export function AddStockDialog({
  items,
  onClose,
  onAdded,
  onStale,
}: {
  items: Item[];
  onClose: () => void;
  onAdded: (record: StockRecord) => void;
  /** The lists are out of date (someone else added the same product); reload them. */
  onStale: () => void;
}) {
  const [itemId, setItemId] = useState("");
  const [quantity, setQuantity] = useState("");
  const add = useMutation(inventoryApi.add);
  const errors = fieldErrors(add.error);

  async function handleSubmit() {
    try {
      const record = await add.run({ itemId: Number(itemId), initialQuantity: Number(quantity) });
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
      error={add.error}
      onSubmit={() => void handleSubmit()}
      onClose={onClose}
    >
      <SelectField
        label="Product"
        hint="Only active products that aren't in your inventory yet."
        error={errors.itemId}
        value={itemId}
        onChange={(event) => setItemId(event.target.value)}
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
        hint="Whole number, at least 1."
        error={errors.initialQuantity}
        type="number"
        inputMode="numeric"
        min={1}
        step={1}
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
        placeholder="20"
        required
      />
    </FormDialog>
  );
}
