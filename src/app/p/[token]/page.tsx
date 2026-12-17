import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/ui";
import type { ResultadoCotacao } from "@/lib/cotacao/tipos";
import { dataBr, hojeBrasilia, linkWhatsapp, mascaraCelular, NOME_UF, reais } from "@/lib/formato";
import { db } from "@/lib/supabase/admin";
import { BotaoImprimir } from "./imprimir";

// Proposta pública: abre sem login, pelo token aleatório (não adivinhável).
// Mostra o retrato gravado na geração (R26): nunca recalcula.

interface Retrato {
  data: string;
  vendedor: { nome: string; whatsapp: string | null; email: string };
  cliente: { nome: string };
  veiculo: { marca: string; modelo: string; ano_modelo: number | null; valor_fipe_centavos: number; uf: string; placa: string };
  categoria: { nome: string | null };
  resultado: ResultadoCotacao;
}

async function buscar(token: string) {
  if (!/^[0-9a-f]{32}$/.test(token)) return null;
  const { data } = await db().from("cotacoes").select("numero, criado_em, valida_ate, retrato").eq("token", token).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const c = await buscar((await params).token);
  return {
    title: c ? `Proposta nº ${String(c.numero).padStart(6, "0")}` : "Proposta",
    robots: { index: false, follow: false },
  };
}

export default async function Proposta({ params }: { params: Promise<{ token: string }> }) {
  const c = await buscar((await params).token);
  if (!c) notFound();
  const r = c.retrato as Retrato;
  const res = r.resultado;
  const numero = String(c.numero).padStart(6, "0");
  const vencida = c.valida_ate && c.valida_ate < hojeBrasilia();
  const v = r.veiculo;

  return (
    <main className="min-h-screen bg-slate-100 px-3 py-6 sm:px-6 sm:py-10 print:bg-white print:p-0">
      <article className="mx-auto max-w-3xl overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-slate-200 print:max-w-none print:rounded-none print:shadow-none print:ring-0">
        <header className="flex flex-col gap-3 bg-marca-800 px-6 py-5 text-white sm:flex-row sm:items-center sm:justify-between">
          <Logo claro />
          <div className="text-sm sm:text-right">
            <p className="font-semibold">Proposta nº {numero}</p>
            <p className="text-marca-100">
              {c.valida_ate ? <>Válida até {dataBr(c.valida_ate)}</> : <>Emitida em {dataBr(r.data)}</>}
            </p>
          </div>
        </header>

        {vencida && (
          <p className="bg-amber-50 px-6 py-2 text-sm text-amber-900">Esta proposta venceu em {dataBr(c.valida_ate)}. Fale com o seu consultor para atualizar os valores.</p>
        )}

        <section className="grid grid-cols-2 gap-x-4 gap-y-4 border-b border-slate-100 px-6 py-5 sm:grid-cols-4">
          <Dado rotulo="Cliente" valor={r.cliente.nome} />
          <Dado rotulo="Veículo" valor={`${v.marca} ${v.modelo}${v.ano_modelo ? ` ${v.ano_modelo}` : ""}`} />
          <Dado rotulo="Valor FIPE" valor={reais(v.valor_fipe_centavos)} />
          <Dado rotulo="Circula em" valor={NOME_UF[v.uf] ?? v.uf} />
        </section>

        {res.status === "ok" ? (
          <>
            <section className="px-4 py-6 sm:px-6">
              <h2 className="mb-1 text-lg font-bold">{res.planos.length > 1 ? "Planos para o seu veículo" : "Plano para o seu veículo"}</h2>
              <p className="mb-4 text-sm text-slate-600">Mensalidade com todos os serviços listados. {res.cupom_pct ? `Já com ${res.cupom_pct}% de desconto.` : ""}</p>
              <div className={`grid gap-4 ${res.planos.length > 1 ? "sm:grid-cols-2" : ""}`}>
                {res.planos.map((p) => (
                  <div key={p.plano} className={`relative flex flex-col rounded-2xl border p-5 break-inside-avoid ${p.selecionado ? "border-2 border-marca-700 bg-marca-50/40" : "border-slate-200"}`}>
                    {p.selecionado && <span className="absolute right-4 top-4 rounded-full bg-marca-700 px-2.5 py-0.5 text-xs font-bold text-white">Escolhido</span>}
                    <h3 className="text-xl font-bold">{p.nome}</h3>
                    <p className="text-sm text-slate-600">{p.descricao}</p>
                    <p className="mt-3 text-3xl font-extrabold tracking-tight text-marca-800">
                      {reais(p.mensalidade_final_centavos)}<span className="text-sm font-medium text-slate-500">/mês</span>
                    </p>
                    {p.adicionais_marcados.length > 0 && (
                      <p className="mt-1 text-xs text-slate-600">
                        Inclui adicionais: {p.adicionais_oferecidos.filter((a) => a.marcado).map((a) => a.nome).join(", ")}
                      </p>
                    )}
                    {p.adesao_final_centavos !== res.adesao_original_centavos && !p.selecionado && (
                      <p className="mt-1 text-xs text-slate-600">Adesão neste plano: {reais(p.adesao_final_centavos)}</p>
                    )}
                    <ul className="mt-4 space-y-1.5 text-sm text-slate-700">
                      {p.servicos.map((s) => (
                        <li key={s} className="flex gap-2"><span className="mt-0.5 text-marca-600">✓</span><span>{s}</span></li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            <section className="grid grid-cols-1 gap-4 bg-slate-50 px-6 py-5 sm:grid-cols-3">
              <Dado rotulo="Adesão (uma vez)" valor={reais(res.adesao_final_centavos)}
                extra={res.adesao_final_centavos !== res.adesao_original_centavos ? `Condição especial (tabela ${reais(res.adesao_original_centavos)})` : undefined} />
              <Dado rotulo="Participação em evento" valor={reais(res.participacao.valor_centavos)}
                extra={res.participacao.tipo === "percentual" ? `${(res.participacao.bps ?? 0) / 100}% da FIPE` : "Valor fixo"} />
              <Dado rotulo="Rastreador" valor={res.cobra_rastreador ? "Obrigatório" : "Não exigido"} />
            </section>
          </>
        ) : res.status === "fora_da_tabela" ? (
          <section className="px-6 py-8">
            <h2 className="text-lg font-bold">Ainda não temos um plano para este veículo</h2>
            <p className="mt-1 text-sm text-slate-600">Fale com o seu consultor: ele pode avaliar outras opções para você.</p>
          </section>
        ) : null}

        <footer className="flex flex-col gap-4 border-t border-slate-100 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Seu consultor</p>
            <p className="font-semibold">{r.vendedor.nome}</p>
            {r.vendedor.whatsapp && <p className="text-sm text-slate-600">{mascaraCelular(r.vendedor.whatsapp)}</p>}
          </div>
          <div className="nao-imprimir flex flex-wrap gap-2">
            {r.vendedor.whatsapp && (
              <a href={linkWhatsapp(r.vendedor.whatsapp, `Olá, ${r.vendedor.nome.split(" ")[0]}! Vi a proposta nº ${numero} e quero conversar.`)}
                target="_blank" rel="noopener noreferrer"
                className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
                Falar no WhatsApp
              </a>
            )}
            <BotaoImprimir />
          </div>
        </footer>
        <p className="px-6 pb-5 text-[11px] leading-relaxed text-slate-400">
          Proposta nº {numero} emitida em {dataBr(r.data)}. Valores calculados pela tabela vigente nessa data e válidos por 7 dias.
          Rumo Proteção Veicular é uma associação de proteção veicular. A participação é paga pelo associado em caso de evento.
        </p>
      </article>
    </main>
  );
}

function Dado({ rotulo, valor, extra }: { rotulo: string; valor: string; extra?: string }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{rotulo}</p>
      <p className="font-bold">{valor}</p>
      {extra && <p className="text-xs text-slate-500">{extra}</p>}
    </div>
  );
}
