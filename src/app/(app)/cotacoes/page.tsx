import Link from "next/link";
import { BotaoLink, Cabecalho, Cartao, Selo, Vazio } from "@/components/ui";
import { exigirLogin } from "@/lib/auth";
import type { ResultadoCotacao } from "@/lib/cotacao/tipos";
import { dataBr, dataHoraBr, hojeBrasilia, reais } from "@/lib/formato";
import { db } from "@/lib/supabase/admin";

export const metadata = { title: "Histórico de cotações" };

interface Retrato {
  cliente: { nome: string };
  veiculo: { marca: string; modelo: string; uf: string };
  vendedor: { nome: string };
  resultado: ResultadoCotacao;
}

export default async function PaginaCotacoes() {
  const eu = await exigirLogin();
  let consulta = db().from("cotacoes").select("id, numero, criado_em, status, valida_ate, token, negociacao_id, retrato").order("numero", { ascending: false }).limit(200);
  if (eu.papel !== "admin") consulta = consulta.eq("vendedor_id", eu.id);
  const { data, error } = await consulta;
  if (error) throw new Error(error.message);
  const hoje = hojeBrasilia();

  return (
    <>
      <Cabecalho titulo="Histórico de cotações" descricao="Cada cotação gerada é um retrato: não muda, mesmo que a tabela mude." />
      {!data?.length ? (
        <Vazio titulo="Nenhuma cotação gerada" texto="As cotações aparecem aqui depois que você clicar em Gerar cotação numa negociação."
          acao={<BotaoLink href="/negociacoes/nova">Nova negociação</BotaoLink>} />
      ) : (
        <Cartao className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Nº</th>
                  <th className="px-4 py-3">Cliente / veículo</th>
                  <th className="px-4 py-3">Resultado</th>
                  <th className="px-4 py-3">Validade</th>
                  {eu.papel === "admin" && <th className="px-4 py-3">Vendedor</th>}
                  <th className="px-4 py-3 text-right">Proposta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((c) => {
                  const r = c.retrato as Retrato;
                  const res = r.resultado;
                  const escolhido = res.status === "ok" ? res.planos.find((p) => p.selecionado) : null;
                  return (
                    <tr key={c.id} className="align-top">
                      <td className="px-4 py-3 font-semibold">{String(c.numero).padStart(6, "0")}<p className="text-xs font-normal text-slate-500">{dataHoraBr(c.criado_em)}</p></td>
                      <td className="px-4 py-3">
                        <Link href={`/negociacoes/${c.negociacao_id}`} className="font-semibold hover:text-marca-700">{r.cliente.nome}</Link>
                        <p className="text-xs text-slate-500">{r.veiculo.marca} {r.veiculo.modelo} · {r.veiculo.uf}</p>
                      </td>
                      <td className="px-4 py-3">
                        {res.status === "ok" ? (
                          escolhido ? <span>{escolhido.nome} · {reais(escolhido.mensalidade_final_centavos)}/mês</span>
                            : <span>{res.planos.map((p) => p.nome).join(", ")}</span>
                        ) : <Selo cor="ambar">Fora da tabela</Selo>}
                      </td>
                      <td className="px-4 py-3">
                        {c.valida_ate ? (c.valida_ate >= hoje ? dataBr(c.valida_ate) : <span className="text-slate-400">Vencida em {dataBr(c.valida_ate)}</span>) : "—"}
                      </td>
                      {eu.papel === "admin" && <td className="px-4 py-3 text-slate-600">{r.vendedor.nome}</td>}
                      <td className="px-4 py-3 text-right">
                        <Link href={`/p/${c.token}`} target="_blank" className="font-semibold text-marca-700 hover:underline">Abrir</Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Cartao>
      )}
    </>
  );
}
