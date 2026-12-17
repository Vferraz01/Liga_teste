import "server-only";
import { db } from "./supabase/admin";
import type { Dados, ListaDeVeiculos } from "./cotacao/tipos";

function falhou(tabela: string, erro: { message: string } | null): never {
  throw new Error(`Erro ao ler ${tabela}: ${erro?.message}`);
}

/** Configuração sem as listas de veículos (leve). */
export async function carregarConfiguracao(): Promise<Omit<Dados, "listas_de_veiculos">> {
  const c = db();
  const [regionais, bases, categorias, servicos, adicionais, planos, tabelas] = await Promise.all([
    c.from("regionais").select("*").order("nome"),
    c.from("bases").select("*").order("nome"),
    c.from("categorias").select("*").order("desempate"),
    c.from("servicos").select("*").order("nome"),
    c.from("adicionais").select("*").order("nome"),
    c.from("planos").select("*").order("ordem"),
    c.from("tabelas").select("*").order("regional").order("vigente_de"),
  ]);
  for (const [nome, r] of Object.entries({ regionais, bases, categorias, servicos, adicionais, planos, tabelas })) {
    if (r.error) falhou(nome, r.error);
  }
  return {
    regionais: regionais.data!,
    bases: bases.data!,
    categorias: categorias.data!,
    servicos: servicos.data!,
    adicionais: adicionais.data!,
    planos: planos.data!,
    tabelas: tabelas.data!,
  };
}

/** Dados completos para o motor: configuração + listas de veículos usadas pelas tabelas. */
export async function carregarDados(): Promise<Dados> {
  const config = await carregarConfiguracao();
  const ids = [...new Set(config.tabelas.map((t) => t.lista_de_veiculos))];
  const { data, error } = await db().from("listas_veiculos").select("id, dados").in("id", ids);
  if (error) falhou("listas_veiculos", error);
  const listas: Record<string, ListaDeVeiculos> = {};
  for (const l of data!) listas[l.id] = l.dados as ListaDeVeiculos;
  return { ...config, listas_de_veiculos: listas };
}
