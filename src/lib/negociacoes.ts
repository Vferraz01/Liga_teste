"use server";
// Ações do fluxo comercial. Todas conferem o login no servidor antes de usar o banco.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirLogin, type Perfil } from "./auth";
import { cotar } from "./cotacao/motor";
import type { EntradaCotacao, ResultadoCotacao, TipoVeiculo } from "./cotacao/tipos";
import { carregarDados } from "./dados";
import { ETAPAS, hojeBrasilia, placaValida, type Etapa } from "./formato";
import { db } from "./supabase/admin";

export interface Veiculo {
  placa: string;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  ano_modelo: number | null;
  valor_fipe_centavos: number;
  uf: string;
  codigo_fipe?: string | null;
  fonte: "fipe" | "manual";
}

export interface Ajustes {
  data?: string;
  base?: string;
  plano?: string | null;
  adicionais?: Record<string, string[]>;
  adesoes?: Record<string, number>;
  cupom_pct?: number | null;
}

type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string; campos?: Record<string, string> };

async function negociacaoDoUsuario(eu: Perfil, id: string) {
  const { data, error } = await db().from("negociacoes").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  if (eu.papel !== "admin" && data.vendedor_id !== eu.id) return null;
  return data;
}

// ---------- Nova negociação ----------

export interface DadosNovaNegociacao {
  cliente_nome: string;
  cliente_celular: string;
  cliente_email: string;
  veiculo: Veiculo;
  observacao?: string;
}

export async function criarNegociacao(d: DadosNovaNegociacao): Promise<Resultado<{ id: string }>> {
  const eu = await exigirLogin();
  const campos: Record<string, string> = {};
  const nome = (d.cliente_nome ?? "").trim();
  const cel = (d.cliente_celular ?? "").replace(/\D/g, "");
  const email = (d.cliente_email ?? "").trim().toLowerCase();
  const v = d.veiculo;
  if (nome.length < 3) campos.cliente_nome = "Informe o nome do cliente";
  if (cel.length < 10 || cel.length > 11) campos.cliente_celular = "Celular com DDD (10 ou 11 dígitos)";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) campos.cliente_email = "E-mail inválido";
  if (!v || !placaValida(v.placa ?? "")) campos.placa = "Placa inválida (ABC-1234 ou ABC1D23)";
  if (!v || !["carro", "moto", "caminhao"].includes(v.tipo)) campos.tipo = "Escolha o tipo";
  if (!v?.marca?.trim()) campos.marca = "Informe a marca";
  if (!v?.modelo?.trim()) campos.modelo = "Informe o modelo";
  if (v?.ano_modelo != null && (v.ano_modelo < 1950 || v.ano_modelo > 2100)) campos.ano_modelo = "Ano inválido";
  if (!v || !Number.isInteger(v.valor_fipe_centavos) || v.valor_fipe_centavos <= 0) campos.valor_fipe = "Informe o valor FIPE";
  if (!v?.uf) campos.uf = "Escolha o estado de circulação";
  if (Object.keys(campos).length) return { ok: false, erro: "Confira os campos destacados.", campos };
  if (!eu.base_id) return { ok: false, erro: "Seu usuário não tem base. Peça ao administrador para definir." };

  const veiculo: Veiculo = {
    placa: v.placa.toUpperCase().replace(/[^A-Z0-9]/g, ""),
    tipo: v.tipo,
    marca: v.marca.trim(),
    modelo: v.modelo.trim(),
    ano_modelo: v.ano_modelo ?? null,
    valor_fipe_centavos: v.valor_fipe_centavos,
    uf: v.uf.toUpperCase(),
    codigo_fipe: v.codigo_fipe ?? null,
    fonte: v.fonte === "fipe" ? "fipe" : "manual",
  };
  const { data, error } = await db()
    .from("negociacoes")
    .insert({
      vendedor_id: eu.id,
      base_id: eu.base_id,
      cliente_nome: nome,
      cliente_celular: cel,
      cliente_email: email || null,
      veiculo,
      observacao: d.observacao?.trim() || null,
    })
    .select("id")
    .single();
  if (error) return { ok: false, erro: `Não foi possível salvar: ${error.message}` };
  revalidatePath("/negociacoes");
  return { ok: true, id: data.id };
}

// ---------- Cotação ----------

async function montarEntrada(eu: Perfil, negociacaoId: string, a: Ajustes) {
  const neg = await negociacaoDoUsuario(eu, negociacaoId);
  if (!neg) return null;
  const v = neg.veiculo as Veiculo;
  const entrada: EntradaCotacao = {
    data: a.data && /^\d{4}-\d{2}-\d{2}$/.test(a.data) ? a.data : hojeBrasilia(),
    // Vendedor cota pela base dele; o administrador pode escolher a base.
    base: eu.papel === "admin" && a.base ? a.base : neg.base_id,
    uf: v.uf,
    tipo: v.tipo,
    marca: v.marca,
    modelo: v.modelo,
    ano_modelo: v.ano_modelo,
    valor_fipe_centavos: v.valor_fipe_centavos,
    plano: a.plano || null,
    adicionais: a.adicionais ?? {},
    adesoes: a.adesoes ?? {},
    cupom_pct: a.cupom_pct || null,
  };
  return { neg, entrada };
}

/** Cálculo em tempo real (não grava nada). */
export async function simularCotacao(negociacaoId: string, ajustes: Ajustes): Promise<ResultadoCotacao | { status: "sem_acesso" }> {
  const eu = await exigirLogin();
  const m = await montarEntrada(eu, negociacaoId, ajustes);
  if (!m) return { status: "sem_acesso" };
  const dados = await carregarDados();
  return cotar(dados, m.entrada);
}

/** R26: gera a cotação e grava o retrato imutável. */
export async function gerarCotacao(negociacaoId: string, ajustes: Ajustes): Promise<Resultado<{ id: string; numero: number; token: string }>> {
  const eu = await exigirLogin();
  const m = await montarEntrada(eu, negociacaoId, ajustes);
  if (!m) return { ok: false, erro: "Negociação não encontrada." };
  const dados = await carregarDados();
  const resultado = cotar(dados, m.entrada);
  if (resultado.status === "erro") return { ok: false, erro: resultado.mensagem };

  const regional = dados.regionais.find((r) => r.id === resultado.regional);
  const tabela = dados.tabelas.find((t) => t.id === resultado.tabela);
  const categoria = dados.categorias.find((c) => c.id === resultado.categoria);
  const base = dados.bases.find((b) => b.id === m.entrada.base);
  const neg = m.neg;

  const retrato = {
    data: m.entrada.data,
    gerada_em: new Date().toISOString(),
    vendedor: { id: eu.id, nome: eu.nome, email: eu.email, whatsapp: eu.whatsapp },
    base: { id: base?.id, nome: base?.nome },
    cliente: { nome: neg.cliente_nome, celular: neg.cliente_celular, email: neg.cliente_email },
    veiculo: neg.veiculo,
    regional: { id: resultado.regional, nome: regional?.nome },
    tabela: { id: resultado.tabela, nome: tabela?.nome },
    categoria: { id: resultado.categoria, nome: categoria?.nome ?? null },
    entrada: m.entrada,
    resultado,
  };

  const { data, error } = await db()
    .from("cotacoes")
    .insert({
      negociacao_id: neg.id,
      vendedor_id: eu.id,
      status: resultado.status,
      valida_ate: resultado.status === "ok" ? resultado.valida_ate : null,
      retrato,
    })
    .select("id, numero, token")
    .single();
  if (error) return { ok: false, erro: `Não foi possível gravar: ${error.message}` };

  if (neg.etapa === "novo_lead") {
    await db().from("negociacoes").update({ etapa: "cotacao", atualizado_em: new Date().toISOString() }).eq("id", neg.id);
  } else {
    await db().from("negociacoes").update({ atualizado_em: new Date().toISOString() }).eq("id", neg.id);
  }
  revalidatePath(`/negociacoes/${neg.id}`);
  revalidatePath("/negociacoes");
  revalidatePath("/cotacoes");
  return { ok: true, id: data.id, numero: data.numero, token: data.token };
}

// ---------- Funil ----------

export async function moverEtapa(negociacaoId: string, etapa: Etapa): Promise<Resultado> {
  const eu = await exigirLogin();
  if (!ETAPAS.some((e) => e.id === etapa)) return { ok: false, erro: "Etapa inválida" };
  const neg = await negociacaoDoUsuario(eu, negociacaoId);
  if (!neg) return { ok: false, erro: "Negociação não encontrada." };
  const { error } = await db().from("negociacoes").update({ etapa, atualizado_em: new Date().toISOString() }).eq("id", neg.id);
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/negociacoes");
  revalidatePath(`/negociacoes/${neg.id}`);
  revalidatePath("/");
  return { ok: true };
}

export async function excluirNegociacao(negociacaoId: string) {
  const eu = await exigirLogin();
  const neg = await negociacaoDoUsuario(eu, negociacaoId);
  if (!neg) return;
  // Cotações geradas são retratos imutáveis: só exclui negociação sem cotação.
  const { count } = await db().from("cotacoes").select("id", { count: "exact", head: true }).eq("negociacao_id", neg.id);
  if (count) return;
  await db().from("negociacoes").delete().eq("id", neg.id);
  revalidatePath("/negociacoes");
  redirect("/negociacoes");
}
