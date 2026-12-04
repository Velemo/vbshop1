export const newDeliveryKey = () => crypto.randomUUID();

export function canConfirmDelivery(status: string, text: string, link: string, media: string) {
  return status === "pending" && !!(text.trim() || link.trim() || media.trim());
}