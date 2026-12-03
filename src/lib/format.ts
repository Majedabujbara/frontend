/** Backend LocalDateTime strings carry no zone; they are shown as local dates. */
export function formatDate(isoLocalDateTime: string): string {
  return new Date(isoLocalDateTime).toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function formatPrice(price: number): string {
  return price.toFixed(2);
}
