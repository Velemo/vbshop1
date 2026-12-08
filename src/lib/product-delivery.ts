export const newDeliveryKey = () => crypto.randomUUID();

export type DeliveryMode = "individual" | "universal";
export function deliveriesForMode<T extends { is_universal?: boolean }>(deliveries: T[], mode: DeliveryMode): T[] {
  return deliveries.filter(d => !!d.is_universal === (mode === "universal"));
}

export function canAddDelivery(deliveries: { is_universal?: boolean; option_index?: number | null }[], mode: DeliveryMode, option: number | null) {
  return mode === "individual" || !deliveriesForMode(deliveries, mode).some(d => (d.option_index ?? null) === option);
}

export function canConfirmDelivery(status: string, text: string, link: string, media: string) {
  return status === "pending" && !!(text.trim() || link.trim() || media.trim());
}