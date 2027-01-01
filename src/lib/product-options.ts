import type { Product } from "./product";

export function optionName(names: unknown, index: number) {
  const name = Array.isArray(names) ? names[index] : null;
  return typeof name === "string" && name.trim() ? name.trim() : `Opção ${index + 1}`;
}

export function optionMedia(gallery: unknown): string[] {
  return Array.isArray(gallery) ? gallery.filter((media): media is string => typeof media === "string" && !!media) : [];
}

export function mediaUnavailable(
  maintenance: boolean,
  optionsEnabled: boolean,
  index: number | null,
  stock: number,
  optionStock: Record<number, number> | undefined,
  gallery?: unknown,
) {
  if (maintenance) return true;
  if (!optionsEnabled) return stock < 1;
  return index === null
    ? optionProductOutOfStock(true, gallery, optionStock)
    : (optionStock?.[index] ?? 0) < 1;
}

export function optionProductOutOfStock(optionsEnabled: boolean, gallery: unknown, optionStock?: Record<number, number>) {
  if (!optionsEnabled || optionStock === undefined) return false;
  const options = optionMedia(gallery);
  return options.length === 0 || options.every((_, index) => (optionStock[index] ?? 0) < 1);
}

export function productOutOfStock(product: Product, optionStock?: Record<number, number>) {
  return product.options_enabled
    ? optionProductOutOfStock(true, product.gallery, optionStock)
    : Number(product.stock) < 1;
}

export function sortHomeProducts(
  products: Product[],
  optionStocks: Record<string, Record<number, number>>,
  random: () => number = Math.random,
) {
  const shuffled = (items: Product[]) => {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };

  const featured = products.filter(product => product.featured_rank != null).sort((a, b) => a.featured_rank! - b.featured_rank!);
  const regular = products.filter(product => product.featured_rank == null);
  const isMaintenance = (product: Product) => !!product.maintenance;
  const isUnavailable = (product: Product) => productOutOfStock(product, optionStocks[product.id]);
  const groups = [
    [...featured.filter(product => !isMaintenance(product) && !isUnavailable(product)), ...shuffled(regular.filter(product => !isMaintenance(product) && !isUnavailable(product)))],
    [...featured.filter(product => !isMaintenance(product) && isUnavailable(product)), ...shuffled(regular.filter(product => !isMaintenance(product) && isUnavailable(product)))],
    [...featured.filter(isMaintenance), ...shuffled(regular.filter(isMaintenance))],
  ];
  return groups.flat();
}

export function displayedProductPrice(product: Product) {
  const prices = product.options_enabled && Array.isArray(product.option_prices)
    ? product.option_prices.map(Number).filter(price => Number.isFinite(price) && price > 0)
    : [];
  return prices.length ? { ...product, price: Math.min(...prices), promo_price: null, promo_ends_at: null } : product;
}