"use server";
// Ações da Configuração. Todas exigem perfil administrador (checado no servidor).
import { revalidatePath } from "next/cache";
import { exigirAdmin } from "./auth";
import type { Adicional, Base, Composicao, Faixa, Plano, Regional, Servico, Tabela } from "./cotacao/tipos";
import { UFS } from "./formato";
import { db } from "./supabase/admin";

type R = { ok: true } | { ok: false; erro: string };

const slug = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

function fim(caminho: string): R {
  revalidatePath(caminho);
  return { ok: true };
}

async function salvar(tabela: string, linha: object, caminho: string): Promise<R> {
  const { error } = await db().from(tabela).upsert(linha);
  if (error) return { ok: false, erro: error.message };
  return fim(caminho);
}

async function idLivre(tabela: string, id: string): Promise<boolean> {
  const { data } = await db().from(tabela).select("id").eq("id", id).maybeSingle();
  return !data;
}

// ---------- Regionais ----------
export async function salvarRegional(r: Regional, nova = false): Promise<R> {
  await exigirAdmin();
  const nome = r.nome?.trim();
  if (!nome) return { ok: false, erro: "Informe o nome" };
  const ufs = [...new Set((r.ufs ?? []).map((u) => u.toUpperCase()))].filter((u) => UFS.includes(u)).sort();
  const id = nova ? slug(nome) : r.id;
  if (!id) return { ok: false, erro: "Nome inválido" };
  if (nova && !(await idLivre("regionais", id))) return { ok: false, erro: "Já existe uma regional com esse nome" };
  // R1: cada estado pertence a uma regional só.
  const { data: outras } = await db().from("regionais").select("id, nome, ufs").neq("id", id);
  for (const o of outras ?? []) {
    const repetidas = ufs.filter((u) => (o.ufs as string[]).includes(u));
    if (repetidas.length) return { ok: false, erro: `${repetidas.join(", ")} já pertence(m) à regional ${o.nome}` };
  }
  return salvar("regionais", { id, nome, ufs }, "/configuracao/regionais");
}

// ---------- Bases ----------
export async function salvarBase(b: Base, nova = false): Promise<R> {
  await exigirAdmin();
  const nome = b.nome?.trim();
  if (!nome) return { ok: false, erro: "Informe o nome" };
  const id = nova ? slug(nome).replace(/_/g, "-") : b.id;
  if (nova && !(await idLivre("bases", id))) return { ok: false, erro: "Já existe uma base com esse nome" };
  return salvar("bases", { id, nome, publico: b.publico === "externo" ? "externo" : "interno", regionais: b.regionais ?? [] }, "/configuracao/bases");
}

// ---------- Serviços ----------
export async function salvarServico(s: Servico, novo = false): Promise<R> {
  await exigirAdmin();
  const nome = s.nome?.trim();
  if (!nome) return { ok: false, erro: "Informe o nome" };
  const id = novo ? slug(nome) : s.id;
  if (novo && !(await idLivre("servicos", id))) return { ok: false, erro: "Já existe um serviço com esse nome" };
  return salvar("servicos", { id, nome, tipo: s.tipo?.trim() || null, descricao: s.descricao?.trim() || null }, "/configuracao/servicos");
}

// ---------- Adicionais ----------
export async function salvarAdicional(a: Adicional, novo = false): Promise<R> {
  await exigirAdmin();
  const nome = a.nome?.trim();
  if (!nome) return { ok: false, erro: "Informe o nome" };
  if (!Number.isInteger(a.preco_centavos) || a.preco_centavos < 0) return { ok: false, erro: "Preço inválido" };
  const id = novo ? slug(nome) : a.id;
  if (novo && !(await idLivre("adicionais", id))) return { ok: false, erro: "Já existe um adicional com esse nome" };
  const conflita = (a.conflita_com ?? []).filter((x) => x !== id);
  const r = await salvar("adicionais", { id, nome, preco_centavos: a.preco_centavos, conflita_com: conflita }, "/configuracao/adicionais");
  if (!r.ok) return r;
  // O conflito vale nos dois sentidos: espelha nos outros adicionais.
  const { data: todos } = await db().from("adicionais").select("id, conflita_com").neq("id", id);
  for (const o of todos ?? []) {
    const lista = new Set(o.conflita_com as string[]);
    const deve = conflita.includes(o.id);
    if (deve !== lista.has(id)) {
      if (deve) lista.add(id); else lista.delete(id);
      await db().from("adicionais").update({ conflita_com: [...lista] }).eq("id", o.id);
    }
  }
  return r;
}

// ---------- Planos ----------
export async function salvarPlano(p: Plano, novo = false): Promise<R> {
  await exigirAdmin();
  const nome = p.nome?.trim();
  if (!nome) return { ok: false, erro: "Informe o nome" };
  if (!["carro", "moto", "caminhao"].includes(p.tipo_veiculo)) return { ok: false, erro: "Tipo de veículo inválido" };
  const id = novo ? slug(nome) : p.id;
  if (novo && !(await idLivre("planos", id))) return { ok: false, erro: "Já existe um plano com esse nome" };
  const composicao: Record<string, Composicao> = {};
  for (const [reg, c] of Object.entries(p.composicao ?? {})) {
    composicao[reg] = {
      servicos: (c.servicos ?? []).map((s) => (s.detalhe?.trim() ? { servico: s.servico, detalhe: s.detalhe.trim() } : { servico: s.servico })),
      adicionais: (c.adicionais ?? []).map((a) => {
        if (!Number.isInteger(a.preco_centavos) || a.preco_centavos < 0) throw new Error("Preço de adicional inválido");
        return { adicional: a.adicional, preco_centavos: a.preco_centavos };
      }),
    };
  }
  return salvar("planos", {
    id, nome, descricao: p.descricao?.trim() ?? "", tipo_veiculo: p.tipo_veiculo,
    ordem: Number(p.ordem) || 0, regionais: p.regionais ?? [], composicao,
  }, "/configuracao/planos");
}

// ---------- Tabelas de preço ----------
function validarFaixas(faixas: Faixa[]): string | null {
  for (const [i, f] of faixas.entries()) {
    const n = `Faixa ${i + 1}`;
    if (!f.categoria) return `${n}: escolha a categoria`;
    if (!Number.isInteger(f.fipe_de_centavos) || !Number.isInteger(f.fipe_ate_centavos) || f.fipe_de_centavos < 0) return `${n}: valores FIPE inválidos`;
    if (f.fipe_ate_centavos < f.fipe_de_centavos) return `${n}: "até" menor que "de"`;
    if (f.adesao_centavos != null && (!Number.isInteger(f.adesao_centavos) || f.adesao_centavos < 0)) return `${n}: adesão inválida`;
    if (f.participacao.tipo === "fixa" && !(Number.isInteger(f.participacao.centavos) && f.participacao.centavos >= 0)) return `${n}: participação inválida`;
    if (f.participacao.tipo === "percentual" && !(Number.isInteger(f.participacao.bps) && f.participacao.bps >= 0)) return `${n}: percentual inválido`;
    for (const [p, v] of Object.entries(f.mensalidades)) if (!Number.isInteger(v) || v < 0) return `${n}: mensalidade de ${p} inválida`;
  }
  // Faixas da mesma categoria não podem se sobrepor.
  const porCat = new Map<string, Faixa[]>();
  for (const f of faixas) porCat.set(f.categoria, [...(porCat.get(f.categoria) ?? []), f]);
  for (const [cat, lista] of porCat) {
    const ord = [...lista].sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos);
    for (let i = 1; i < ord.length; i++) {
      if (ord[i].fipe_de_centavos <= ord[i - 1].fipe_ate_centavos) return `Faixas de ${cat} se sobrepõem`;
    }
  }
  return null;
}

export async function salvarTabela(t: Tabela): Promise<R> {
  await exigirAdmin();
  if (!t.nome?.trim()) return { ok: false, erro: "Informe o nome" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t.vigente_de)) return { ok: false, erro: "Vigência inicial inválida" };
  if (t.vigente_ate && (!/^\d{4}-\d{2}-\d{2}$/.test(t.vigente_ate) || t.vigente_ate < t.vigente_de)) return { ok: false, erro: "Vigência final inválida" };
  if (!Number.isInteger(t.adesao_padrao_centavos) || t.adesao_padrao_centavos < 0) return { ok: false, erro: "Adesão padrão inválida" };
  const erroFaixas = validarFaixas(t.faixas ?? []);
  if (erroFaixas) return { ok: false, erro: erroFaixas };
  const faixas = [...t.faixas].sort((a, b) => a.categoria.localeCompare(b.categoria) || a.fipe_de_centavos - b.fipe_de_centavos);
  // R11: o teto é o maior "até" de cada categoria.
  const teto: Record<string, number> = {};
  for (const f of faixas) teto[f.categoria] = Math.max(teto[f.categoria] ?? 0, f.fipe_ate_centavos);
  const r = await salvar("tabelas", {
    id: t.id, regional: t.regional, nome: t.nome.trim(), vigente_de: t.vigente_de, vigente_ate: t.vigente_ate || null,
    adesao_padrao_centavos: t.adesao_padrao_centavos, lista_de_veiculos: t.lista_de_veiculos, teto_centavos: teto, faixas,
  }, "/configuracao/tabelas");
  revalidatePath(`/configuracao/tabelas/${t.id}`);
  return r;
}

/** Copia uma tabela como nova vigência (mesma lista de veículos e faixas). */
export async function duplicarTabela(id: string, vigenteDe: string): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  await exigirAdmin();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(vigenteDe)) return { ok: false, erro: "Data inválida" };
  const { data: t } = await db().from("tabelas").select("*").eq("id", id).maybeSingle();
  if (!t) return { ok: false, erro: "Tabela não encontrada" };
  const novoId = `${t.regional}-${vigenteDe}`;
  if (!(await idLivre("tabelas", novoId))) return { ok: false, erro: "Já existe tabela dessa regional começando nessa data" };
  const { error } = await db().from("tabelas").insert({ ...t, id: novoId, nome: `${t.nome} (cópia de ${vigenteDe})`, vigente_de: vigenteDe, vigente_ate: null });
  if (error) return { ok: false, erro: error.message };
  revalidatePath("/configuracao/tabelas");
  return { ok: true, id: novoId };
}

// ---------- Usuários ----------
export interface UsuarioForm {
  id?: string;
  nome: string;
  email: string;
  senha?: string;
  papel: "admin" | "vendedor";
  base_id: string;
  whatsapp: string;
  ativo: boolean;
}

export async function salvarUsuario(u: UsuarioForm): Promise<R> {
  const eu = await exigirAdmin();
  const nome = u.nome?.trim();
  const email = u.email?.trim().toLowerCase();
  if (!nome) return { ok: false, erro: "Informe o nome" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? "")) return { ok: false, erro: "E-mail inválido" };
  if (!["admin", "vendedor"].includes(u.papel)) return { ok: false, erro: "Perfil inválido" };
  if (!u.base_id) return { ok: false, erro: "Escolha a base" };
  const whatsapp = (u.whatsapp ?? "").replace(/\D/g, "") || null;
  if (u.id === eu.id && (!u.ativo || u.papel !== "admin")) return { ok: false, erro: "Você não pode tirar o seu próprio acesso de administrador" };

  let id = u.id;
  if (!id) {
    if (!u.senha || u.senha.length < 8) return { ok: false, erro: "Senha com pelo menos 8 caracteres" };
    const { data, error } = await db().auth.admin.createUser({ email, password: u.senha, email_confirm: true });
    if (error || !data.user) return { ok: false, erro: error?.message.includes("already") ? "Já existe usuário com esse e-mail" : `Erro: ${error?.message}` };
    id = data.user.id;
  } else if (u.senha) {
    if (u.senha.length < 8) return { ok: false, erro: "Senha com pelo menos 8 caracteres" };
    const { error } = await db().auth.admin.updateUserById(id, { password: u.senha });
    if (error) return { ok: false, erro: error.message };
  }
  return salvar("perfis", { id, nome, email, papel: u.papel, base_id: u.base_id, whatsapp, ativo: u.ativo }, "/configuracao/usuarios");
}
