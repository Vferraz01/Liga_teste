"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BarraSalvar, useSalvar } from "@/components/salvar";
import { Botao, Campo, Cartao, cx, Entrada, Selecao } from "@/components/ui";
import type { Faixa, Tabela } from "@/lib/cotacao/tipos";
import { duplicarTabela, salvarTabela } from "@/lib/configuracao";
import { mascaraDinheiro, paraCentavos } from "@/lib/formato";

type Op = { id: string; nome: string };

// Edição em texto ("R$" com vírgula) e conversão para centavos só no salvar.
interface FaixaTxt {
  categoria: string; de: string; ate: string; adesao: string;
  partTipo: "fixa" | "percentual"; partValor: string; rastreador: boolean; mensalidades: Record<string, string>;
}
const din = (c: number | null | undefined) => (c == null ? "" : mascaraDinheiro(String(c)) || "0,00");
const paraTxt = (f: Faixa): FaixaTxt => ({
  categoria: f.categoria, de: din(f.fipe_de_centavos), ate: din(f.fipe_ate_centavos), adesao: din(f.adesao_centavos),
  partTipo: f.participacao.tipo,
  partValor: f.participacao.tipo === "fixa" ? din(f.participacao.centavos) : String(f.participacao.bps / 100).replace(".", ","),
  rastreador: f.cobra_rastreador,
  mensalidades: Object.fromEntries(Object.entries(f.mensalidades).map(([k, v]) => [k, din(v)])),
});

export function EditorTabela({ tabela, planos, categorias, regional }: { tabela: Tabela; planos: Op[]; categorias: Op[]; regional: string }) {
  const router = useRouter();
  const [t, setT] = useState({ nome: tabela.nome, de: tabela.vigente_de, ate: tabela.vigente_ate ?? "", adesao: din(tabela.adesao_padrao_centavos) });
  const [faixas, setFaixas] = useState<FaixaTxt[]>(tabela.faixas.map(paraTxt));
  const [filtro, setFiltro] = useState<string>(tabela.faixas[0]?.categoria ?? "carro");
  const s = useSalvar();
  const [novaData, setNovaData] = useState("");
  const [dup, iniciarDup] = useTransition();
  const [erroDup, setErroDup] = useState<string | null>(null);

  const visiveis = faixas.map((f, i) => ({ f, i })).filter(({ f }) => f.categoria === filtro);
  const cats = categorias;

  function mudar(i: number, p: Partial<FaixaTxt>) { setFaixas(faixas.map((f, k) => (k === i ? { ...f, ...p } : f))); s.limpar(); }
  function adicionar() {
    const ult = visiveis.at(-1)?.f;
    const deC = ult ? (paraCentavos(ult.ate) ?? 0) + 1 : 0;
    setFaixas([...faixas, { categoria: filtro, de: din(deC), ate: "", adesao: "", partTipo: "fixa", partValor: "", rastreador: false, mensalidades: {} }]);
  }

  function salvar() {
    const conv: Faixa[] = faixas.map((f) => {
      const mens: Record<string, number> = {};
      for (const [k, v] of Object.entries(f.mensalidades)) if (v.trim() !== "") mens[k] = paraCentavos(v) ?? -1;
      const pv = f.partTipo === "fixa" ? { tipo: "fixa" as const, centavos: paraCentavos(f.partValor) ?? -1 }
        : { tipo: "percentual" as const, bps: Math.round(Number(f.partValor.replace(",", ".")) * 100) };
      return {
        categoria: f.categoria, fipe_de_centavos: paraCentavos(f.de) ?? -1, fipe_ate_centavos: paraCentavos(f.ate) ?? -1,
        adesao_centavos: f.adesao.trim() ? paraCentavos(f.adesao) : null, participacao: pv, cobra_rastreador: f.rastreador, mensalidades: mens,
      };
    });
    s.executar(() => salvarTabela({
      ...tabela, nome: t.nome, vigente_de: t.de, vigente_ate: t.ate || null, adesao_padrao_centavos: paraCentavos(t.adesao) ?? -1, faixas: conv,
    }));
  }

  return (
    <div className="mt-2 space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{tabela.nome}</h1>
      <p className="-mt-3 text-sm text-slate-600">Regional {regional} · lista de veículos “{tabela.lista_de_veiculos}” (importada)</p>

      <Cartao className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Campo rotulo="Nome"><Entrada value={t.nome} onChange={(e) => { setT({ ...t, nome: e.target.value }); s.limpar(); }} /></Campo>
        <Campo rotulo="Vigente de"><Entrada type="date" value={t.de} onChange={(e) => { setT({ ...t, de: e.target.value }); s.limpar(); }} /></Campo>
        <Campo rotulo="Vigente até" ajuda="Vazio = sem fim"><Entrada type="date" value={t.ate} onChange={(e) => { setT({ ...t, ate: e.target.value }); s.limpar(); }} /></Campo>
        <Campo rotulo="Adesão padrão (R$)" ajuda="Vale quando a faixa não tem adesão própria">
          <Entrada value={t.adesao} inputMode="numeric" onChange={(e) => { setT({ ...t, adesao: mascaraDinheiro(e.target.value) || "0,00" }); s.limpar(); }} />
        </Campo>
      </Cartao>

      <Cartao className="p-5">
        <div className="mb-3 flex flex-wrap gap-1.5">
          {cats.map((c) => {
            const qtd = faixas.filter((f) => f.categoria === c.id).length;
            return (
              <button key={c.id} onClick={() => setFiltro(c.id)} className={cx("rounded-lg px-3 py-1.5 text-sm font-semibold",
                filtro === c.id ? "bg-marca-100 text-marca-800" : "text-slate-600 hover:bg-slate-100")}>{c.nome} <span className="text-xs opacity-70">({qtd})</span></button>
            );
          })}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2 pr-2">FIPE de (R$)</th><th className="py-2 pr-2">FIPE até (R$)</th>
                {planos.map((p) => <th key={p.id} className="py-2 pr-2">{p.nome} (R$/mês)</th>)}
                <th className="py-2 pr-2">Participação</th><th className="py-2 pr-2">Adesão</th><th className="py-2 pr-2">Rastr.</th><th />
              </tr>
            </thead>
            <tbody>
              {visiveis.map(({ f, i }) => (
                <tr key={i} className="border-t border-slate-100">
                  <td className="py-1.5 pr-2"><Entrada className="py-1.5" value={f.de} inputMode="numeric" onChange={(e) => mudar(i, { de: mascaraDinheiro(e.target.value) || "0,00" })} /></td>
                  <td className="py-1.5 pr-2"><Entrada className="py-1.5" value={f.ate} inputMode="numeric" onChange={(e) => mudar(i, { ate: mascaraDinheiro(e.target.value) })} /></td>
                  {planos.map((p) => (
                    <td key={p.id} className="py-1.5 pr-2">
                      <Entrada className="py-1.5" value={f.mensalidades[p.id] ?? ""} placeholder="—" inputMode="numeric"
                        onChange={(e) => mudar(i, { mensalidades: { ...f.mensalidades, [p.id]: mascaraDinheiro(e.target.value) } })} />
                    </td>
                  ))}
                  <td className="py-1.5 pr-2">
                    <div className="flex gap-1">
                      <Selecao className="w-20 px-1 py-1.5" value={f.partTipo} onChange={(e) => mudar(i, { partTipo: e.target.value as FaixaTxt["partTipo"], partValor: "" })}>
                        <option value="fixa">R$</option><option value="percentual">%</option>
                      </Selecao>
                      <Entrada className="w-24 py-1.5" value={f.partValor} inputMode="decimal"
                        onChange={(e) => mudar(i, { partValor: f.partTipo === "fixa" ? mascaraDinheiro(e.target.value) : e.target.value.replace(/[^\d,]/g, "") })} />
                    </div>
                  </td>
                  <td className="py-1.5 pr-2"><Entrada className="w-24 py-1.5" value={f.adesao} placeholder="padrão" inputMode="numeric" onChange={(e) => mudar(i, { adesao: mascaraDinheiro(e.target.value) })} /></td>
                  <td className="py-1.5 pr-2 text-center"><input type="checkbox" className="h-4 w-4 accent-marca-700" checked={f.rastreador} onChange={(e) => mudar(i, { rastreador: e.target.checked })} /></td>
                  <td className="py-1.5"><button className="rounded px-2 text-red-600 hover:bg-red-50" onClick={() => { setFaixas(faixas.filter((_, k) => k !== i)); s.limpar(); }} aria-label="Remover faixa">✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visiveis.length && <p className="py-4 text-sm text-slate-500">Sem faixas nesta categoria: veículos dela saem como fora da tabela.</p>}
        </div>
        <Botao variante="fantasma" className="mt-2 px-2" onClick={adicionar}>+ Adicionar faixa</Botao>
        <p className="mt-1 text-xs text-slate-500">Mensalidade vazia = o plano não aparece nessa faixa. O teto da categoria é calculado pelo maior “até”.</p>
      </Cartao>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <Cartao className="p-4">
          <p className="mb-2 text-sm font-semibold">Nova vigência a partir desta tabela</p>
          <div className="flex flex-wrap gap-2">
            <Entrada type="date" value={novaData} onChange={(e) => setNovaData(e.target.value)} className="w-auto" />
            <Botao variante="secundario" className="px-3 py-2" disabled={!novaData || dup}
              onClick={() => iniciarDup(async () => {
                setErroDup(null);
                const r = await duplicarTabela(tabela.id, novaData);
                if (r.ok) router.push(`/configuracao/tabelas/${r.id}`); else setErroDup(r.erro);
              })}>{dup ? "Copiando…" : "Duplicar"}</Botao>
          </div>
          {erroDup && <p className="mt-1 text-xs text-red-600">{erroDup}</p>}
          <p className="mt-1 text-xs text-slate-500">Lembre de fechar a vigência desta tabela, se for o caso.</p>
        </Cartao>
        <BarraSalvar {...s} rotulo="Salvar tabela" onSalvar={salvar} />
      </div>
    </div>
  );
}
