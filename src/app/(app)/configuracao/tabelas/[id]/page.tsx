import Link from "next/link";
import { notFound } from "next/navigation";
import { carregarConfiguracao } from "@/lib/dados";
import { EditorTabela } from "./editor";

export const metadata = { title: "Editar tabela" };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await carregarConfiguracao();
  const t = c.tabelas.find((x) => x.id === decodeURIComponent(id));
  if (!t) notFound();
  return (
    <>
      <Link href="/configuracao/tabelas" className="text-sm font-semibold text-marca-700 hover:underline">← Tabelas de preços</Link>
      <EditorTabela tabela={t} planos={c.planos.map((p) => ({ id: p.id, nome: p.nome }))} categorias={c.categorias.map((x) => ({ id: x.id, nome: x.nome }))}
        regional={c.regionais.find((r) => r.id === t.regional)?.nome ?? t.regional} />
    </>
  );
}
