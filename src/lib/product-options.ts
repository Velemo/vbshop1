import type { Product } from "./product";

export function optionName(names: unknown, index: number) {
  const name = Array.isArray(names) ? names[index] : null;
  return typeof name === "string" && name.trim() ? name.trim() : `Opção ${index + 1}`;
}

export function optionMedia(gallery: unknown): string[] {
  return Array.isArray(gallery) ? gallery.filter((media): media is string => typeof media === "string" && !!media) : [];
}

export function mediaUnavailable(maintenance: boolean, optionsEnabled: boolean, index: number | null, stock: number, optionStock: Record<number, number>) {
  return maintenance || (optionsEnabled ? index !== null && (optionStock[index] ?? 0) < 1 : stock < 1);
}

export function displayedProductPrice(product: Product) {
  const prices = product.options_enabled && Array.isArray(product.option_prices)
    ? product.option_prices.map(Number).filter(price => Number.isFinite(price) && price > 0)
    : [];
  return prices.length ? { ...product, price: Math.min(...prices), promo_price: null, promo_ends_at: null } : product;
}