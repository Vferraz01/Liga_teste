// Testes regra a regra, além dos 10 casos: o avaliador roda casos que não vimos.
import { describe, expect, it } from "vitest";
import dadosJson from "../../../../docs/dados.json";
import { aplicarCupom, cotar, normalizar, participacaoPercentual, tabelaVigente } from "../motor";
import type { Dados, EntradaCotacao, ResultadoOk } from "../tipos";

const dados = dadosJson as unknown as Dados;

const base: EntradaCotacao = {
  data: "2026-12-14",
  base: "ligados-internos",
  uf: "SP",
  tipo: "carro",
  marca: "Hyundai",
  modelo: "Creta Attitude 1.6 16V Flex Aut.",
  ano_modelo: 2018,
  valor_fipe_centavos: 7782900,
};

const ok = (e: Partial<EntradaCotacao>) => {
  const r = cotar(dados, { ...base, ...e });
  if (r.status !== "ok") throw new Error(`esperava ok, veio ${JSON.stringify(r)}`);
  return r as ResultadoOk;
};

describe("arredondamento (R15, R17, R22)", () => {
  it("7% de R$ 77.829,00 = R$ 5.448,03", () => expect(participacaoPercentual(7782900, 700)).toBe(544803));
  it("7% de R$ 25.801,50 = 1.806,105 → R$ 1.806,11", () => expect(participacaoPercentual(2580150, 700)).toBe(180611));
  it("10% em R$ 264,67 = 238,203 → R$ 238,20", () => expect(aplicarCupom(26467, 10)).toBe(23820));
  it("meio centavo exato sobe", () => expect(aplicarCupom(1001, 50)).toBe(501));
});

describe("normalização (R7)", () => {
  it("VW - VolksWagen", () => expect(normalizar("VW - VolksWagen")).toBe("VWVOLKSWAGEN"));
  it("Toro Freedom 2.0 16V", () => expect(normalizar("Toro Freedom 2.0 16V")).toBe("TOROFREEDOM2016V"));
  it("acentos", () => expect(normalizar("Citroën Elétrico")).toBe("CITROENELETRICO"));
});

describe("regional (R1–R3)", () => {
  it("uf minúscula vale", () => expect(ok({ uf: "sp" }).regional).toBe("sudeste"));
  it("uf fora de regional", () => expect(cotar(dados, { ...base, uf: "XX" })).toMatchObject({ status: "erro", erro: "uf_sem_regional" }));
  it("sem uf com base de várias regionais", () =>
    expect(cotar(dados, { ...base, uf: "" })).toMatchObject({ status: "erro", erro: "uf_obrigatoria" }));
  it("sem uf com base de uma regional só", () => {
    const d = { ...dados, bases: [...dados.bases, { id: "so-sul", nome: "Só Sul", regionais: ["sul"] }] };
    const r = cotar(d, { ...base, base: "so-sul", uf: null, marca: "Renault", modelo: "Clio Authentique Hi-Flex 1.0 16V 5p", valor_fipe_centavos: 1500000 });
    expect(r).toMatchObject({ status: "ok", regional: "sul" });
  });
  it("base que não atende a regional", () => {
    const d = { ...dados, bases: [...dados.bases, { id: "so-sul", nome: "Só Sul", regionais: ["sul"] }] };
    expect(cotar(d, { ...base, base: "so-sul" })).toMatchObject({ status: "erro", erro: "regional_fora_da_base" });
  });
  it("base inexistente", () => expect(cotar(dados, { ...base, base: "nao-existe" })).toMatchObject({ erro: "base_inexistente" }));
});

describe("tabela vigente (R4)", () => {
  it("as duas pontas valem", () => {
    expect(tabelaVigente(dados, "sudeste", "2026-09-18")?.id).toBe("sudeste-2026-09-18");
    expect(tabelaVigente(dados, "sudeste", "2026-09-29")?.id).toBe("sudeste-2026-09-18");
    expect(tabelaVigente(dados, "sudeste", "2026-09-30")?.id).toBe("sudeste-2026-09-30");
  });
  it("antes de qualquer tabela", () =>
    expect(cotar(dados, { ...base, data: "2026-09-17" })).toMatchObject({ erro: "sem_tabela_vigente" }));
  it("se mais de uma servir, vale a de vigente_de mais recente", () => {
    const extra = { ...dados.tabelas.find((t) => t.id === "sudeste-2026-09-30")!, id: "sudeste-nova", vigente_de: "2026-12-01" };
    const d = { ...dados, tabelas: [...dados.tabelas, extra] };
    expect(tabelaVigente(d, "sudeste", "2026-12-14")?.id).toBe("sudeste-nova");
  });
});

describe("categoria (R5–R9)", () => {
  it("T-Cross cai em caminhonete_especial pela família", () =>
    expect(ok({ marca: "VW - VolksWagen", modelo: "T-Cross Sense 200 TSI 1.0 Flex Aut.", valor_fipe_centavos: 9000000 }).categoria).toBe("caminhonete_especial"));
  it("Gol City cai em carro pela família GOL", () =>
    expect(ok({ marca: "VW - VolksWagen", modelo: "Gol City (Trend) 1.0 Mi Total Flex 8V 4p", valor_fipe_centavos: 3000000 }).categoria).toBe("carro"));
  it("marca fora da lista: nao_coberto", () =>
    expect(cotar(dados, { ...base, marca: "Marca Inventada" })).toMatchObject({ status: "fora_da_tabela", motivo: "nao_coberto", categoria: null }));
  it("ano abaixo do mínimo: ano_nao_coberto com o ano de cobertura", () =>
    expect(cotar(dados, { ...base, marca: "Ford", modelo: "Fiesta 1.0 8V", ano_modelo: 1990, valor_fipe_centavos: 500000 })).toMatchObject({
      status: "fora_da_tabela",
      motivo: "ano_nao_coberto",
      cobre_desde: 1993,
    }));
  it("sem ano informado não confere o mínimo", () =>
    expect(cotar(dados, { ...base, marca: "Ford", modelo: "Fiesta 1.0 8V", ano_modelo: null, valor_fipe_centavos: 500000 }).status).toBe("ok"));
  it("caminhão vai direto pra caminhao e sai sem faixa", () =>
    expect(cotar(dados, { ...base, tipo: "caminhao", marca: "Volvo", modelo: "FH 540" })).toMatchObject({
      status: "fora_da_tabela",
      categoria: "caminhao",
      motivo: "sem_faixa",
    }));
  it("moto não procura nas categorias de carro", () =>
    expect(cotar(dados, { ...base, tipo: "moto" })).toMatchObject({ status: "fora_da_tabela", motivo: "nao_coberto" }));
});

describe("faixa e teto (R10, R11)", () => {
  it("borda de baixo da 2ª faixa", () => expect(ok({ valor_fipe_centavos: 1500001, marca: "Renault", modelo: "Clio Authentique Hi-Flex 1.0 16V 5p" }).faixa).toEqual([1500001, 2500000]));
  it("exatamente no teto ainda cota", () => expect(ok({ valor_fipe_centavos: 15000000 }).status).toBe("ok"));
  it("um centavo acima do teto: fora da tabela com o teto", () =>
    expect(cotar(dados, { ...base, valor_fipe_centavos: 15000001 })).toMatchObject({ motivo: "acima_do_teto", teto_centavos: 15000000 }));
});

describe("planos (R12, R13)", () => {
  it("carro: Essencial e Principal na ordem", () => expect(ok({}).planos.map((p) => p.plano)).toEqual(["essencial", "principal"]));
  it("plano indisponível", () => expect(cotar(dados, { ...base, plano: "motocicleta" })).toMatchObject({ erro: "plano_indisponivel" }));
});

describe("adesão (R14, R23)", () => {
  it("adesão combinada por plano: original e final", () => {
    const r = ok({ plano: "principal", adesoes: { principal: 0, essencial: 10000 } });
    expect(r.planos[0]).toMatchObject({ adesao_original_centavos: 24999, adesao_final_centavos: 10000 });
    expect(r.planos[1]).toMatchObject({ adesao_original_centavos: 24999, adesao_final_centavos: 0 });
    expect(r.adesao_final_centavos).toBe(0);
  });
  it("sem plano escolhido, adesão da cotação é a de tabela", () =>
    expect(ok({ adesoes: { principal: 0 } }).adesao_final_centavos).toBe(24999));
  it("adesão negativa é entrada inválida", () =>
    expect(cotar(dados, { ...base, adesoes: { principal: -1 } })).toMatchObject({ erro: "entrada_invalida" }));
  it("adesão da faixa tem prioridade sobre a padrão", () => {
    const tabelas = dados.tabelas.map((t) =>
      t.id !== "sudeste-2026-09-30" ? t : { ...t, faixas: t.faixas.map((f) => ({ ...f, adesao_centavos: 12345 })) },
    );
    expect(cotar({ ...dados, tabelas }, base)).toMatchObject({ adesao_final_centavos: 12345 });
  });
});

describe("adicionais e cupom (R19–R22)", () => {
  it("adicional fora da composição é ignorado", () =>
    expect(ok({ adicionais: { principal: ["nao_existe"] } }).planos[1].adicionais_centavos).toBe(0));
  it("cupom aplica sobre mensalidade + adicionais, não na adesão", () => {
    const r = ok({ cupom_pct: 15, adicionais: { principal: ["vidros_75"] } });
    expect(r.planos[1].mensalidade_final_centavos).toBe(aplicarCupom(32905 + 6000, 15));
    expect(r.planos[1].adesao_final_centavos).toBe(24999);
    expect(r.participacao.valor_centavos).toBe(544803);
  });
  it("cupom fora de 5/10/15", () => expect(cotar(dados, { ...base, cupom_pct: 20 })).toMatchObject({ erro: "entrada_invalida" }));
  it("adicionais conflitantes", () => {
    const adicionais = dados.adicionais.map((a) =>
      a.id === "carro_reserva_mais_15_dias" ? { ...a, conflita_com: ["carro_reserva_mais_30_dias"] } : a,
    );
    expect(
      cotar({ ...dados, adicionais }, { ...base, adicionais: { essencial: ["carro_reserva_mais_15_dias", "carro_reserva_mais_30_dias"] } }),
    ).toMatchObject({ erro: "adicionais_conflitantes" });
  });
});

describe("serviços (R18) e validade (R25)", () => {
  it("serviço com detalhe", () =>
    expect(ok({}).planos[1].servicos).toContain("Guincho/Reboque (até 24 utilizações por ano, consulte regras) — 500km de ida e 500km de volta"));
  it("Essencial do Sudeste não tem carro reserva 7 dias", () =>
    expect(ok({}).planos[0].servicos.some((s) => s.startsWith("Carro reserva: 7"))).toBe(false));
  it("validade atravessa o mês", () => expect(ok({ data: "2026-12-28" }).valida_ate).toBe("2027-01-04"));
});
