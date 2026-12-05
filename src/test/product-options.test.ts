import { describe, expect, it } from "vitest";
import { mediaUnavailable, optionMedia, optionName } from "@/lib/product-options";

describe("Opções de produto separadas da capa", () => {
  it("conta quatro imagens da galeria como quatro opções, sem a capa", () => {
    expect(optionMedia(["conta1.jpg", "conta2.jpg", "conta3.jpg", "conta4.jpg"])).toHaveLength(4);
  });
  it("mostra o nome Conta um definido pelo ADM", () => {
    expect(optionName(["Conta um", "Conta dois"], 0)).toBe("Conta um");
    expect(optionName(["Conta um", "Conta dois"], 1)).toBe("Conta dois");
  });
  it("mantém a capa a cores mesmo com opções esgotadas", () => {
    expect(mediaUnavailable(false, true, null, 0, { 0: 0, 1: 2 })).toBe(false);
  });
  it("aplica preto e branco apenas à opção sem estoque", () => {
    expect(mediaUnavailable(false, true, 0, 0, { 0: 0, 1: 2 })).toBe(true);
    expect(mediaUnavailable(false, true, 1, 0, { 0: 0, 1: 2 })).toBe(false);
  });
  it("em manutenção, aplica preto e branco à capa e a todas as opções", () => {
    for (const index of [null, 0, 1, 2, 3]) {
      expect(mediaUnavailable(true, true, index, 10, { 0: 10, 1: 10, 2: 10, 3: 10 })).toBe(true);
    }
  });
});