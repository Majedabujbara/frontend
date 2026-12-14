/** Backend LocalDateTime strings carry no zone; they are shown as local dates. */
export function formatDate(isoLocalDateTime: string): string {
  return new Date(isoLocalDateTime).toLocaleDateString(undefined, { dateStyle: "medium" });
}

/** Date and time, e.g. for when an order was placed or a payment was made. */
export function formatDateTime(isoLocalDateTime: string): string {
  return new Date(isoLocalDateTime).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function formatPrice(price: number): string {
  return price.toFixed(2);
}
