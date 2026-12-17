import Link from "next/link";
import { SeletorEtapa } from "@/components/acoes-negociacao";
import { BotaoLink, Cabecalho, corEtapa, Selo, Vazio } from "@/components/ui";
import { exigirLogin } from "@/lib/auth";
import { ETAPAS, reais } from "@/lib/formato";
import type { Veiculo } from "@/lib/negociacoes";
import { db } from "@/lib/supabase/admin";

export const metadata = { title: "Funil" };

export default async function PaginaFunil({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const eu = await exigirLogin();
  const { q } = await searchParams;
  let consulta = db().from("negociacoes").select("id, etapa, cliente_nome, veiculo, atualizado_em, vendedor_id, perfis(nome), cotacoes(count)").order("atualizado_em", { ascending: false });
  if (eu.papel !== "admin") consulta = consulta.eq("vendedor_id", eu.id);
  if (q) consulta = consulta.ilike("cliente_nome", `%${q}%`);
  const { data: negs, error } = await consulta;
  if (error) throw new Error(error.message);

  return (
    <>
      <Cabecalho
        titulo="Funil de negociações"
        descricao={eu.papel === "admin" ? "Todas as negociações da operação." : "Suas negociações, da entrada à venda."}
        acoes={<BotaoLink href="/negociacoes/nova">+ Nova negociação</BotaoLink>}
      />
      <form className="mb-4 max-w-sm">
        <input name="q" defaultValue={q} placeholder="Buscar cliente…" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      </form>
      {!negs?.length ? (
        <Vazio titulo={q ? "Nenhuma negociação encontrada" : "Seu funil está vazio"} texto="Comece cadastrando um cliente e o veículo dele."
          acao={<BotaoLink href="/negociacoes/nova">Nova negociação</BotaoLink>} />
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-4">
          <div className="grid min-w-[1100px] grid-cols-5 gap-3">
            {ETAPAS.map((e) => {
              const lista = negs.filter((n) => n.etapa === e.id);
              return (
                <div key={e.id} className="rounded-2xl bg-slate-100 p-2.5">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <Selo cor={corEtapa(e.id)}>{e.nome}</Selo>
                    <span className="text-xs font-semibold text-slate-500">{lista.length}</span>
                  </div>
                  <div className="space-y-2">
                    {lista.map((n) => {
                      const v = n.veiculo as Veiculo;
                      const qtd = (n.cotacoes as { count: number }[])?.[0]?.count ?? 0;
                      return (
                        <div key={n.id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                          <Link href={`/negociacoes/${n.id}`} className="block">
                            <p className="truncate text-sm font-semibold hover:text-marca-700">{n.cliente_nome}</p>
                            <p className="truncate text-xs text-slate-600">{v.marca} {v.modelo}</p>
                            <p className="mt-1 text-xs text-slate-500">{reais(v.valor_fipe_centavos)} · {v.uf} · {qtd} cotaç{qtd === 1 ? "ão" : "ões"}</p>
                            {eu.papel === "admin" && <p className="text-xs text-slate-400">{(n.perfis as unknown as { nome: string } | null)?.nome}</p>}
                          </Link>
                          <div className="mt-2"><SeletorEtapa id={n.id} etapa={n.etapa} compacto /></div>
                        </div>
                      );
                    })}
                    {!lista.length && <p className="px-1 py-3 text-center text-xs text-slate-400">Nada aqui</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
