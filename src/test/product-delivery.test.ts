import { describe, expect, it } from "vitest";
import { canAddDelivery, canConfirmDelivery, deliveriesForMode, newDeliveryKey } from "@/lib/product-delivery";

describe("Entregas individuais", () => {
  it("gera chaves distintas para novos conteúdos", () => {
    const keys = Array.from({ length: 100 }, newDeliveryKey);
    expect(new Set(keys).size).toBe(100);
  });
  it("exige resultado antes de confirmar entrega", () => {
    expect(canConfirmDelivery("pending", "  ", "", "")).toBe(false);
    expect(canConfirmDelivery("pending", "Resultado do cliente", "", "")).toBe(true);
  });
  it("não permite confirmar novamente uma entrega concluída", () => {
    expect(canConfirmDelivery("delivered", "Resultado", "", "")).toBe(false);
  });
});

describe("Modo de entrega", () => {
  const contents = [{ is_universal: false, option_index: 0 }, { is_universal: true, option_index: 0 }];
  it("mantém as entregas individuais separadas do conteúdo universal", () => {
    expect(deliveriesForMode(contents, "individual")).toEqual([contents[0]]);
    expect(deliveriesForMode(contents, "universal")).toEqual([contents[1]]);
  });
  it("permite apenas um conteúdo universal por opção", () => {
    expect(canAddDelivery(contents, "universal", 0)).toBe(false);
    expect(canAddDelivery(contents, "universal", 1)).toBe(true);
    expect(canAddDelivery([{ is_universal: true }], "universal", null)).toBe(false);
  });
  it("permite vários conteúdos diferentes no modo Full Entregas", () => {
    expect(canAddDelivery(contents, "individual", 0)).toBe(true);
  });
});