// Roda os 10 casos de conferência do docs/dados.json e compara ao centavo.
import { describe, expect, it } from "vitest";
import dadosJson from "../../../../docs/dados.json";
import { cotar } from "../motor";
import type { Dados, EntradaCotacao } from "../tipos";

const dados = dadosJson as unknown as Dados & {
  casos_de_conferencia: { casos: { id: string; titulo: string; entrada: EntradaCotacao; esperado: Record<string, unknown> }[] };
};

/** Recorta o resultado para só as chaves que o esperado traz. */
function projetar(real: unknown, esperado: unknown): unknown {
  if (Array.isArray(esperado)) {
    return Array.isArray(real) ? esperado.map((e, i) => projetar(real[i], e)) : real;
  }
  if (esperado && typeof esperado === "object") {
    if (!real || typeof real !== "object") return real;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(esperado)) out[k] = projetar((real as Record<string, unknown>)[k], (esperado as Record<string, unknown>)[k]);
    return out;
  }
  return real;
}

describe("casos de conferência (dados.json)", () => {
  for (const caso of dados.casos_de_conferencia.casos) {
    it(`${caso.id}: ${caso.titulo}`, () => {
      const resultado = cotar(dados, caso.entrada);
      expect(projetar(resultado, caso.esperado)).toEqual(caso.esperado);
    });
  }
});
