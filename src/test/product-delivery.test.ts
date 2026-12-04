import { describe, expect, it } from "vitest";
import { canConfirmDelivery, newDeliveryKey } from "@/lib/product-delivery";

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