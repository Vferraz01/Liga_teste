// Motor de cotação: funções puras, sem I/O. Recebe os dados (tabelas) e a
// entrada, devolve erro, fora da tabela ou ok. As regras R1..R25 estão em
// docs/playbook.md; cada trecho indica a regra que implementa.

import type {
  Categoria,
  CodigoErro,
  Dados,
  EntradaCotacao,
  Faixa,
  MarcaNaLista,
  MotivoForaDaTabela,
  PlanoCotado,
  ResultadoCotacao,
  ResultadoErro,
  ResultadoForaDaTabela,
  Tabela,
  TipoVeiculo,
} from "./tipos";

export const CUPONS_VALIDOS = [5, 10, 15] as const;
export const DIAS_VALIDADE = 7;

const MENSAGENS_ERRO: Record<CodigoErro, string> = {
  entrada_invalida: "Dados de entrada inválidos",
  base_inexistente: "Base não encontrada",
  uf_sem_regional: "Estado de circulação não pertence a nenhuma regional",
  uf_obrigatoria: "Escolha o estado de circulação",
  regional_fora_da_base: "Sua base não atende a regional desse estado",
  sem_tabela_vigente: "Não há tabela de preços vigente nessa data",
  sem_plano_na_faixa: "Nenhum plano disponível para essa faixa de valor",
  plano_indisponivel: "O plano escolhido não está disponível para esse veículo",
  adicionais_conflitantes: "Há adicionais que não podem ser marcados juntos",
};

const MENSAGENS_FORA: Record<MotivoForaDaTabela, string> = {
  nao_coberto: "Sem plano disponível para esse veículo",
  ano_nao_coberto: "Ano do veículo não coberto",
  sem_faixa: "Categoria do veículo sem faixa de preço na tabela",
  acima_do_teto: "Valor FIPE acima do teto da tabela",
};

// R5: em quais categorias cada tipo pode cair.
const CATEGORIAS_POR_TIPO: Record<TipoVeiculo, string[]> = {
  carro: ["carro", "importado", "caminhonete_especial", "van"],
  moto: ["moto"],
  caminhao: ["caminhao"],
};

function erro(codigo: CodigoErro, mensagem?: string): ResultadoErro {
  return { status: "erro", erro: codigo, mensagem: mensagem ?? MENSAGENS_ERRO[codigo] };
}

/** R7: tira acento, maiúscula, apaga tudo que não é letra ou número. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/** R17: divisão inteira arredondando meio centavo pra cima (valores >= 0). */
export function dividirArredondando(numerador: number, divisor: number): number {
  return Math.floor((numerador * 2 + divisor) / (divisor * 2));
}

/** R15: participação percentual = FIPE × bps ÷ 10.000, meio centavo pra cima. */
export function participacaoPercentual(valorFipe: number, bps: number): number {
  return dividirArredondando(valorFipe * bps, 10_000);
}

/** R22: (mensalidade + adicionais) × (100 − cupom) ÷ 100, meio centavo pra cima. */
export function aplicarCupom(valor: number, cupomPct: number): number {
  if (!cupomPct) return valor;
  return dividirArredondando(valor * (100 - cupomPct), 100);
}

/** R25: data + N dias, em "AAAA-MM-DD". */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d + dias));
  return dt.toISOString().slice(0, 10);
}

function dataValida(data: unknown): data is string {
  if (typeof data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const [a, m, d] = data.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function inteiroNaoNegativo(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0;
}

function validarEntrada(e: EntradaCotacao): string | null {
  if (!e || typeof e !== "object") return "Entrada ausente";
  if (!dataValida(e.data)) return "Data inválida";
  if (typeof e.base !== "string" || !e.base) return "Base não informada";
  if (!["carro", "moto", "caminhao"].includes(e.tipo)) return "Tipo de veículo inválido";
  if (typeof e.marca !== "string" || typeof e.modelo !== "string") return "Marca e modelo são obrigatórios";
  if (!inteiroNaoNegativo(e.valor_fipe_centavos)) return "Valor FIPE inválido";
  if (e.ano_modelo != null && !(Number.isInteger(e.ano_modelo) && e.ano_modelo > 0)) return "Ano inválido";
  if (e.cupom_pct != null && e.cupom_pct !== 0 && !(CUPONS_VALIDOS as readonly number[]).includes(e.cupom_pct))
    return "Cupom deve ser de 5, 10 ou 15%";
  if (e.adesoes != null) {
    if (typeof e.adesoes !== "object") return "Adesões inválidas";
    for (const v of Object.values(e.adesoes)) {
      if (v != null && !inteiroNaoNegativo(v)) return "Adesão combinada deve ser um valor de zero pra cima";
    }
  }
  if (e.adicionais != null && typeof e.adicionais !== "object") return "Adicionais inválidos";
  return null;
}

/** R4: tabela vigente da regional na data. */
export function tabelaVigente(dados: Dados, regional: string, data: string): Tabela | null {
  const candidatas = dados.tabelas.filter(
    (t) => t.regional === regional && t.vigente_de <= data && (!t.vigente_ate || data <= t.vigente_ate),
  );
  if (candidatas.length === 0) return null;
  return candidatas.reduce((a, b) => (b.vigente_de > a.vigente_de ? b : a));
}

interface Achado {
  categoria: Categoria;
  marca: MarcaNaLista;
  /** 2 = versão exata; 1 = família */
  forca: number;
  /** comprimento da família (normalizada) */
  comprimento: number;
}

/** R5–R8: classifica o veículo numa categoria pela lista de veículos da tabela. */
export function classificarVeiculo(
  dados: Dados,
  tabela: Tabela,
  tipo: TipoVeiculo,
  marca: string,
  modelo: string,
): { categoria: Categoria; marca: MarcaNaLista | null } | null {
  const permitidas = CATEGORIAS_POR_TIPO[tipo];
  const categorias = dados.categorias.filter((c) => permitidas.includes(c.id));

  if (tipo === "caminhao") {
    const cat = categorias.find((c) => c.id === "caminhao");
    return cat ? { categoria: cat, marca: null } : null;
  }

  const lista = dados.listas_de_veiculos[tabela.lista_de_veiculos] ?? {};
  const marcaN = normalizar(marca);
  const modeloN = normalizar(modelo);
  if (!marcaN || !modeloN) return null;

  let melhor: Achado | null = null;
  for (const cat of categorias) {
    for (const m of lista[cat.id] ?? []) {
      if (normalizar(m.marca) !== marcaN) continue;
      let achado: Achado | null = null;
      if (m.versoes.some((v) => normalizar(v) === modeloN)) {
        achado = { categoria: cat, marca: m, forca: 2, comprimento: Infinity };
      } else {
        for (const f of m.familias) {
          const fN = normalizar(f);
          if (fN && modeloN.startsWith(fN) && (!achado || fN.length > achado.comprimento)) {
            achado = { categoria: cat, marca: m, forca: 1, comprimento: fN.length };
          }
        }
      }
      if (achado && (!melhor || melhorQue(achado, melhor))) melhor = achado;
    }
  }
  return melhor ? { categoria: melhor.categoria, marca: melhor.marca } : null;
}

function melhorQue(a: Achado, b: Achado): boolean {
  if (a.forca !== b.forca) return a.forca > b.forca; // versão vence família
  if (a.comprimento !== b.comprimento) return a.comprimento > b.comprimento; // família mais longa
  return a.categoria.desempate < b.categoria.desempate; // menor desempate
}

/** R11: teto da categoria = maior fipe_ate das faixas dela. */
export function tetoDaCategoria(tabela: Tabela, categoria: string): number | null {
  const faixas = tabela.faixas.filter((f) => f.categoria === categoria);
  if (faixas.length === 0) return null;
  return Math.max(...faixas.map((f) => f.fipe_ate_centavos));
}

function foraDaTabela(
  regional: string,
  tabela: string,
  categoria: string | null,
  motivo: MotivoForaDaTabela,
  extra: { teto_centavos?: number | null; cobre_desde?: number | null } = {},
): ResultadoForaDaTabela {
  let mensagem = MENSAGENS_FORA[motivo];
  if (motivo === "ano_nao_coberto" && extra.cobre_desde) mensagem = `Ano não coberto: cobre a partir de ${extra.cobre_desde}`;
  if (motivo === "acima_do_teto" && extra.teto_centavos != null)
    mensagem = `Valor FIPE acima do teto de ${formatarReais(extra.teto_centavos)}`;
  return {
    status: "fora_da_tabela",
    regional,
    tabela,
    categoria,
    motivo,
    mensagem,
    teto_centavos: extra.teto_centavos ?? null,
    cobre_desde: extra.cobre_desde ?? null,
  };
}

export function formatarReais(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Calcula a cotação. Função pura. */
export function cotar(dados: Dados, entrada: EntradaCotacao): ResultadoCotacao {
  const invalida = validarEntrada(entrada);
  if (invalida) return erro("entrada_invalida", invalida);

  // R3: a base precisa existir.
  const base = dados.bases.find((b) => b.id === entrada.base);
  if (!base) return erro("base_inexistente");

  // R1/R2: regional pelo estado de circulação.
  let regionalId: string;
  const uf = (entrada.uf ?? "").trim().toUpperCase();
  if (uf) {
    const reg = dados.regionais.find((r) => r.ufs.some((u) => u.toUpperCase() === uf));
    if (!reg) return erro("uf_sem_regional");
    regionalId = reg.id;
  } else {
    if (base.regionais.length !== 1) return erro("uf_obrigatoria");
    regionalId = base.regionais[0];
  }

  // R3: a base precisa atender a regional.
  if (!base.regionais.includes(regionalId)) return erro("regional_fora_da_base");

  // R4: tabela vigente.
  const tabela = tabelaVigente(dados, regionalId, entrada.data);
  if (!tabela) return erro("sem_tabela_vigente");

  // R5–R8: categoria pela lista da tabela.
  const classif = classificarVeiculo(dados, tabela, entrada.tipo, entrada.marca, entrada.modelo);
  if (!classif) return foraDaTabela(regionalId, tabela.id, null, "nao_coberto");
  const categoria = classif.categoria.id;

  // R9: ano mínimo da marca na categoria.
  const anoMin = classif.marca?.ano_minimo ?? null;
  if (anoMin != null && entrada.ano_modelo != null && entrada.ano_modelo < anoMin) {
    return foraDaTabela(regionalId, tabela.id, categoria, "ano_nao_coberto", { cobre_desde: anoMin });
  }

  // R10: faixas da categoria.
  const faixasCat = tabela.faixas.filter((f) => f.categoria === categoria);
  if (faixasCat.length === 0) return foraDaTabela(regionalId, tabela.id, categoria, "sem_faixa");

  // R11: teto.
  const teto = tetoDaCategoria(tabela, categoria)!;
  const valor = entrada.valor_fipe_centavos;
  if (valor > teto) return foraDaTabela(regionalId, tabela.id, categoria, "acima_do_teto", { teto_centavos: teto });

  const faixa: Faixa | undefined = faixasCat.find(
    (f) => f.fipe_de_centavos <= valor && valor <= f.fipe_ate_centavos,
  );
  // Buraco entre faixas: não há preço para esse valor.
  if (!faixa) return foraDaTabela(regionalId, tabela.id, categoria, "sem_faixa");

  // R12: planos com mensalidade na faixa e que atendem a regional.
  const planos = dados.planos
    .filter((p) => faixa.mensalidades[p.id] != null && p.regionais.includes(regionalId))
    .sort((a, b) => a.ordem - b.ordem);

  // R13
  if (planos.length === 0) return erro("sem_plano_na_faixa");
  const escolhido = entrada.plano || null;
  if (escolhido && !planos.some((p) => p.id === escolhido)) return erro("plano_indisponivel");

  // R14: adesão de tabela.
  const adesaoTabela = faixa.adesao_centavos ?? tabela.adesao_padrao_centavos;

  // R15/R17: participação.
  const part = faixa.participacao;
  const participacao =
    part.tipo === "fixa"
      ? { tipo: "fixa" as const, bps: null, valor_centavos: part.centavos }
      : { tipo: "percentual" as const, bps: part.bps, valor_centavos: participacaoPercentual(valor, part.bps) };

  const cupom = entrada.cupom_pct ?? 0;
  const nomeServico = new Map(dados.servicos.map((s) => [s.id, s.nome]));
  const catalogoAdicionais = new Map(dados.adicionais.map((a) => [a.id, a]));

  const planosCotados: PlanoCotado[] = [];
  for (const p of planos) {
    const comp = p.composicao[regionalId] ?? { servicos: [], adicionais: [] };

    // R18: serviços da composição na regional, na ordem da lista.
    const servicos = comp.servicos.map((s) => {
      const nome = nomeServico.get(s.servico) ?? s.servico;
      return s.detalhe ? `${nome} — ${s.detalhe}` : nome;
    });

    // R19: só os adicionais da composição; o resto é ignorado.
    const pedidos = new Set(entrada.adicionais?.[p.id] ?? []);
    const oferecidos = comp.adicionais.map((a) => ({
      id: a.adicional,
      nome: catalogoAdicionais.get(a.adicional)?.nome ?? a.adicional,
      preco_centavos: a.preco_centavos,
      marcado: pedidos.has(a.adicional),
    }));
    const marcados = oferecidos.filter((a) => a.marcado);

    // R21: adicionais que se excluem.
    for (const a of marcados) {
      const conflitos = catalogoAdicionais.get(a.id)?.conflita_com ?? [];
      for (const b of marcados) {
        if (a.id === b.id) continue;
        const conflitosB = catalogoAdicionais.get(b.id)?.conflita_com ?? [];
        if (conflitos.includes(b.id) || conflitosB.includes(a.id)) {
          return erro(
            "adicionais_conflitantes",
            `"${a.nome}" e "${b.nome}" não podem ser marcados juntos no plano ${p.nome}`,
          );
        }
      }
    }

    // R20/R22/R24: mensalidade final = (tabela + adicionais) com cupom.
    const original = faixa.mensalidades[p.id];
    const somaAdicionais = marcados.reduce((s, a) => s + a.preco_centavos, 0);
    const final = aplicarCupom(original + somaAdicionais, cupom);

    // R23: adesão combinada por plano.
    const combinada = entrada.adesoes?.[p.id];
    const adesaoFinal = combinada != null ? combinada : adesaoTabela;

    planosCotados.push({
      plano: p.id,
      nome: p.nome,
      descricao: p.descricao ?? "",
      selecionado: p.id === escolhido,
      servicos,
      qtd_servicos: servicos.length,
      adicionais_oferecidos: oferecidos,
      adicionais_marcados: marcados.map((a) => a.id),
      mensalidade_original_centavos: original,
      adicionais_centavos: somaAdicionais,
      cupom_pct: cupom,
      mensalidade_final_centavos: final,
      adesao_original_centavos: adesaoTabela,
      adesao_final_centavos: adesaoFinal,
    });
  }

  // R23: adesão da cotação = a do plano escolhido; sem plano, a de tabela.
  const adesaoCotacao = escolhido
    ? planosCotados.find((p) => p.plano === escolhido)!.adesao_final_centavos
    : adesaoTabela;

  return {
    status: "ok",
    regional: regionalId,
    tabela: tabela.id,
    categoria,
    faixa: [faixa.fipe_de_centavos, faixa.fipe_ate_centavos],
    participacao,
    cobra_rastreador: faixa.cobra_rastreador, // R16
    adesao_original_centavos: adesaoTabela,
    adesao_final_centavos: adesaoCotacao,
    cupom_pct: cupom,
    plano_escolhido: escolhido,
    planos: planosCotados,
    valida_ate: somarDias(entrada.data, DIAS_VALIDADE), // R25
  };
}
