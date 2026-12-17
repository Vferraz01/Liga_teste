import { Cabecalho } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { carregarConfiguracao } from "@/lib/dados";
import { db } from "@/lib/supabase/admin";
import { EditorUsuarios } from "./editor";

export const metadata = { title: "Usuários" };

export default async function Pagina() {
  const eu = await exigirAdmin();
  const [{ data: perfis }, c] = await Promise.all([db().from("perfis").select("*").order("nome"), carregarConfiguracao()]);
  return (
    <>
      <Cabecalho titulo="Usuários" descricao="Quem vende cota; quem administra também mexe na Configuração. Cada usuário cota pela sua base." />
      <EditorUsuarios usuarios={perfis ?? []} bases={c.bases.map((b) => ({ id: b.id, nome: b.nome }))} euId={eu.id} />
    </>
  );
}
