"use server";
import { redirect } from "next/navigation";
import { clienteSessao } from "@/lib/supabase/server";
import { db } from "@/lib/supabase/admin";

export async function entrar(_: { erro?: string } | undefined, form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const senha = String(form.get("senha") ?? "");
  if (!email || !senha) return { erro: "Informe e-mail e senha." };

  const supabase = await clienteSessao();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error || !data.user) return { erro: "E-mail ou senha incorretos." };

  const { data: perfil } = await db().from("perfis").select("ativo").eq("id", data.user.id).maybeSingle();
  if (!perfil?.ativo) {
    await supabase.auth.signOut();
    return { erro: "Usuário sem acesso. Fale com o administrador." };
  }
  redirect("/");
}

export async function sair() {
  const supabase = await clienteSessao();
  await supabase.auth.signOut();
  redirect("/login");
}
