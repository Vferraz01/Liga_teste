import Link from "next/link";
import { notFound } from "next/navigation";
import { EnviarWhatsapp, SeletorEtapa } from "@/components/acoes-negociacao";
import { BotaoLink, Cartao, Selo } from "@/components/ui";
import { exigirLogin } from "@/lib/auth";
import type { ResultadoCotacao } from "@/lib/cotacao/tipos";
import { carregarConfiguracao } from "@/lib/dados";
import { dataBr, dataHoraBr, hojeBrasilia, mascaraCelular, mascaraPlaca, NOME_TIPO, NOME_UF, reais } from "@/lib/formato";
import { excluirNegociacao, type Veiculo } from "@/lib/negociacoes";
import { db } from "@/lib/supabase/admin";
import { Cotador } from "./cotador";

export const metadata = { title: "Negociação" };

export default async function PaginaNegociacao({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const eu = await exigirLogin();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: neg } = await db().from("negociacoes").select("*, perfis(nome)").eq("id", id).maybeSingle();
  if (!neg || (eu.papel !== "admin" && neg.vendedor_id !== eu.id)) notFound();

  const [{ data: cotacoes }, config] = await Promise.all([
    db().from("cotacoes").select("id, numero, criado_em, status, valida_ate, token, retrato").eq("negociacao_id", id).order("numero", { ascending: false }),
    carregarConfiguracao(),
  ]);
  const v = neg.veiculo as Veiculo;
  const mapa = <T extends { id: string; nome: string }>(l: T[]) => Object.fromEntries(l.map((x) => [x.id, x.nome]));

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link href="/negociacoes" className="text-sm font-semibold text-marca-700 hover:underline">← Funil</Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{neg.cliente_nome}</h1>
          <p className="text-sm text-slate-600">
            {v.marca} {v.modelo} {v.ano_modelo ?? ""} · aberta em {dataHoraBr(neg.criado_em)}
            {eu.papel === "admin" && ` · vendedor ${(neg.perfis as { nome: string } | null)?.nome ?? ""}`}
          </p>
        </div>
        <SeletorEtapa id={neg.id} etapa={neg.etapa} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-1">
          <Cartao className="p-5">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">Cliente</h2>
            <dl className="space-y-2 text-sm">
              <Linha r="Nome" v={neg.cliente_nome} />
              <Linha r="Celular" v={mascaraCelular(neg.cliente_celular)} />
              <Linha r="E-mail" v={neg.cliente_email ?? "—"} />
            </dl>
          </Cartao>
          <Cartao className="p-5">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">Veículo</h2>
            <dl className="space-y-2 text-sm">
              <Linha r="Placa" v={mascaraPlaca(v.placa)} />
              <Linha r="Tipo" v={NOME_TIPO[v.tipo]} />
              <Linha r="Marca" v={v.marca} />
              <Linha r="Modelo" v={v.modelo} />
              <Linha r="Ano modelo" v={v.ano_modelo ? String(v.ano_modelo) : "—"} />
              <Linha r="Valor FIPE" v={reais(v.valor_fipe_centavos)} />
              <Linha r="Circula em" v={`${NOME_UF[v.uf] ?? v.uf} (${v.uf})`} />
              <Linha r="Origem" v={v.fonte === "fipe" ? `FIPE ${v.codigo_fipe ?? ""}` : "Digitado à mão"} />
            </dl>
          </Cartao>
          {!cotacoes?.length && (
            <form action={excluirNegociacao.bind(null, neg.id)}>
              <button className="text-xs font-semibold text-red-700 hover:underline">Excluir negociação</button>
            </form>
          )}
        </div>

        <div className="space-y-6 lg:col-span-2">
          <section>
            <h2 className="mb-3 text-lg font-bold">Cotar</h2>
            <Cotador
              negociacaoId={neg.id}
              hoje={hojeBrasilia()}
              admin={eu.papel === "admin"}
              bases={config.bases.map((b) => ({ id: b.id, nome: b.nome }))}
              baseNegociacao={neg.base_id}
              nomes={{ regionais: mapa(config.regionais), tabelas: mapa(config.tabelas), categorias: mapa(config.categorias) }}
            />
          </section>

          <section>
            <h2 className="mb-3 text-lg font-bold">Cotações geradas</h2>
            {!cotacoes?.length ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-600">
                Nenhuma cotação gerada ainda. Ajuste os planos acima e clique em <strong>Gerar cotação</strong>.
              </p>
            ) : (
              <div className="space-y-2">
                {cotacoes.map((c) => {
                  const r = (c.retrato as { resultado: ResultadoCotacao }).resultado;
                  const escolhido = r.status === "ok" ? r.planos.find((p) => p.selecionado) : null;
                  return (
                    <Cartao key={c.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-sm">
                        <p className="font-semibold">
                          Nº {String(c.numero).padStart(6, "0")}{" "}
                          {c.status === "ok" ? <Selo cor="marca">Com planos</Selo> : <Selo cor="ambar">Fora da tabela</Selo>}
                        </p>
                        <p className="text-slate-600">
                          {dataHoraBr(c.criado_em)}
                          {escolhido && ` · ${escolhido.nome} ${reais(escolhido.mensalidade_final_centavos)}/mês`}
                          {c.valida_ate && ` · válida até ${dataBr(c.valida_ate)}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <BotaoLink href={`/p/${c.token}`} target="_blank" variante="secundario" className="px-3 py-2">Ver proposta</BotaoLink>
                        {c.status === "ok" && (
                          <EnviarWhatsapp celular={neg.cliente_celular} token={c.token} nome={neg.cliente_nome}
                            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700" />
                        )}
                      </div>
                    </Cartao>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function Linha({ r, v }: { r: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate-500">{r}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );
}
