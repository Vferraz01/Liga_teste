import Link from "next/link";
import { BotaoLink, Cabecalho, Cartao, corEtapa, Selo } from "@/components/ui";
import { exigirLogin } from "@/lib/auth";
import { ETAPAS, hojeBrasilia, nomeEtapa } from "@/lib/formato";
import { db } from "@/lib/supabase/admin";

export const metadata = { title: "Início" };

export default async function Inicio() {
  const eu = await exigirLogin();
  const hoje = hojeBrasilia();
  const inicioDia = new Date(`${hoje}T00:00:00-03:00`).toISOString();

  let negs = db().from("negociacoes").select("id, etapa, cliente_nome, atualizado_em");
  let cots = db().from("cotacoes").select("id, status, criado_em");
  if (eu.papel !== "admin") { negs = negs.eq("vendedor_id", eu.id); cots = cots.eq("vendedor_id", eu.id); }
  const [{ data: n }, { data: c }] = await Promise.all([negs.order("atualizado_em", { ascending: false }), cots]);
  const negociacoes = n ?? [];
  const cotacoes = c ?? [];

  const abertas = negociacoes.filter((x) => !["venda", "perdida"].includes(x.etapa)).length;
  const propostasHoje = cotacoes.filter((x) => x.criado_em >= inicioDia && x.status === "ok").length;
  const vendas = negociacoes.filter((x) => x.etapa === "venda").length;

  return (
    <>
      <Cabecalho titulo={`Olá, ${eu.nome.split(" ")[0]}!`} descricao="O resumo do seu dia." acoes={<BotaoLink href="/negociacoes/nova">+ Nova negociação</BotaoLink>} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Numero rotulo="Negociações abertas" valor={abertas} href="/negociacoes" />
        <Numero rotulo="Propostas geradas hoje" valor={propostasHoje} href="/cotacoes" />
        <Numero rotulo="Vendas" valor={vendas} href="/negociacoes" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Cartao className="p-5 lg:col-span-1">
          <h2 className="mb-3 font-bold">Funil</h2>
          <div className="space-y-2">
            {ETAPAS.map((e) => {
              const qtd = negociacoes.filter((x) => x.etapa === e.id).length;
              const pct = negociacoes.length ? Math.round((qtd / negociacoes.length) * 100) : 0;
              return (
                <div key={e.id}>
                  <div className="flex justify-between text-sm"><span>{e.nome}</span><span className="font-semibold">{qtd}</span></div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-marca-600" style={{ width: `${pct}%` }} /></div>
                </div>
              );
            })}
          </div>
        </Cartao>
        <Cartao className="p-5 lg:col-span-2">
          <h2 className="mb-3 font-bold">Últimas movimentações</h2>
          {negociacoes.length === 0 ? (
            <p className="text-sm text-slate-600">Nada por aqui ainda. <Link href="/negociacoes/nova" className="font-semibold text-marca-700 hover:underline">Cadastre a primeira negociação</Link>.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {negociacoes.slice(0, 6).map((x) => (
                <li key={x.id} className="flex items-center justify-between py-2.5 text-sm">
                  <Link href={`/negociacoes/${x.id}`} className="font-medium hover:text-marca-700">{x.cliente_nome}</Link>
                  <Selo cor={corEtapa(x.etapa)}>{nomeEtapa(x.etapa)}</Selo>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>
    </>
  );
}

function Numero({ rotulo, valor, href }: { rotulo: string; valor: number; href: string }) {
  return (
    <Link href={href}>
      <Cartao className="p-5 transition hover:border-marca-200">
        <p className="text-sm text-slate-600">{rotulo}</p>
        <p className="mt-1 text-3xl font-extrabold tracking-tight">{valor}</p>
      </Cartao>
    </Link>
  );
}
