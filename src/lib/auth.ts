import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./supabase/admin";
import { clienteSessao } from "./supabase/server";

export type Papel = "admin" | "vendedor";

export interface Perfil {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  base_id: string | null;
  whatsapp: string | null;
  ativo: boolean;
}

/** Usuário logado + perfil, ou null. Valida o token no Supabase Auth (getUser). */
export const sessaoAtual = cache(async (): Promise<Perfil | null> => {
  const supabase = await clienteSessao();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: perfil } = await db().from("perfis").select("*").eq("id", data.user.id).maybeSingle();
  if (!perfil || !perfil.ativo) return null;
  return perfil as Perfil;
});

export async function exigirLogin(): Promise<Perfil> {
  const p = await sessaoAtual();
  if (!p) redirect("/login");
  return p;
}

export async function exigirAdmin(): Promise<Perfil> {
  const p = await exigirLogin();
  if (p.papel !== "admin") redirect("/");
  return p;
}
