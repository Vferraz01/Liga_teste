"use client";
import { useState } from "react";
import { BarraSalvar, useSalvar } from "@/components/salvar";
import { Campo, Cartao, cx, Entrada, Selecao } from "@/components/ui";
import type { Adicional, Composicao, Plano, Regional, Servico } from "@/lib/cotacao/tipos";
import { salvarPlano } from "@/lib/configuracao";
import { mascaraDinheiro, paraCentavos } from "@/lib/formato";

interface Props { planos: Plano[]; regionais: Regional[]; servicos: Servico[]; adicionais: Adicional[] }

const VAZIO: Plano = { id: "", nome: "", descricao: "", tipo_veiculo: "carro", ordem: 100, regionais: [], composicao: {} };

export function EditorPlanos(props: Props) {
  const [sel, setSel] = useState(props.planos[0]?.id ?? "__novo");
  const plano = sel === "__novo" ? VAZIO : props.planos.find((p) => p.id === sel)!;
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {props.planos.map((p) => (
          <button key={p.id} onClick={() => setSel(p.id)} className={cx("rounded-full border px-4 py-1.5 text-sm font-semibold",
            sel === p.id ? "border-marca-700 bg-marca-700 text-white" : "border-slate-300 bg-white")}>{p.nome}</button>
        ))}
        <button onClick={() => setSel("__novo")} className={cx("rounded-full border border-dashed px-4 py-1.5 text-sm font-semibold",
          sel === "__novo" ? "border-marca-700 text-marca-700" : "border-slate-300 text-slate-600")}>+ Novo plano</button>
      </div>
      <FormPlano key={sel} inicial={plano} novo={sel === "__novo"} {...props} />
    </>
  );
}

function FormPlano({ inicial, novo, regionais, servicos, adicionais }: Props & { inicial: Plano; novo: boolean }) {
  const [p, setP] = useState<Plano>(structuredClone(inicial));
  const [reg, setReg] = useState(regionais[0]?.id ?? "");
  const [precos, setPrecos] = useState<Record<string, string>>({});
  const s = useSalvar();
  const comp: Composicao = p.composicao[reg] ?? { servicos: [], adicionais: [] };
  const nomeServ = new Map(servicos.map((x) => [x.id, x.nome]));

  function setComp(c: Composicao) { setP({ ...p, composicao: { ...p.composicao, [reg]: c } }); s.limpar(); }
  function copiarDe(origem: string) { if (p.composicao[origem]) setComp(structuredClone(p.composicao[origem])); }
  function mover(i: number, d: -1 | 1) {
    const l = [...comp.servicos]; const j = i + d;
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]]; setComp({ ...comp, servicos: l });
  }
  const fora = servicos.filter((x) => !comp.servicos.some((c) => c.servico === x.id));

  function salvar() {
    // aplica os preços digitados
    const comp2 = structuredClone(p.composicao);
    for (const [chave, txt] of Object.entries(precos)) {
      const [r, a] = chave.split("|");
      const item = comp2[r]?.adicionais.find((x) => x.adicional === a);
      if (item) item.preco_centavos = paraCentavos(txt) ?? -1;
    }
    s.executar(() => salvarPlano({ ...p, composicao: comp2 }, novo));
  }

  return (
    <div className="space-y-4">
      <Cartao className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Campo rotulo="Nome"><Entrada value={p.nome} onChange={(e) => { setP({ ...p, nome: e.target.value }); s.limpar(); }} /></Campo>
        <Campo rotulo="Descrição"><Entrada value={p.descricao} onChange={(e) => { setP({ ...p, descricao: e.target.value }); s.limpar(); }} /></Campo>
        <Campo rotulo="Tipo de veículo">
          <Selecao value={p.tipo_veiculo} onChange={(e) => { setP({ ...p, tipo_veiculo: e.target.value as Plano["tipo_veiculo"] }); s.limpar(); }}>
            <option value="carro">Carro</option><option value="moto">Moto</option><option value="caminhao">Caminhão</option>
          </Selecao>
        </Campo>
        <Campo rotulo="Ordem de exibição"><Entrada type="number" value={p.ordem} onChange={(e) => { setP({ ...p, ordem: Number(e.target.value) }); s.limpar(); }} /></Campo>
        <div className="sm:col-span-2 lg:col-span-4">
          <p className="mb-1.5 text-sm font-medium text-slate-700">Atende as regionais</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {regionais.map((r) => (
              <label key={r.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-marca-700" checked={p.regionais.includes(r.id)}
                  onChange={(e) => { setP({ ...p, regionais: e.target.checked ? [...p.regionais, r.id] : p.regionais.filter((x) => x !== r.id) }); s.limpar(); }} />
                {r.nome}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-slate-500">O plano só aparece numa cotação se atender a regional e tiver mensalidade na faixa da tabela.</p>
        </div>
      </Cartao>

      <Cartao className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {regionais.map((r) => (
              <button key={r.id} onClick={() => setReg(r.id)} className={cx("rounded-lg px-3 py-1.5 text-sm font-semibold",
                reg === r.id ? "bg-marca-100 text-marca-800" : "text-slate-600 hover:bg-slate-100")}>{r.nome}</button>
            ))}
          </div>
          <Selecao value="" onChange={(e) => e.target.value && copiarDe(e.target.value)} className="w-auto">
            <option value="">Copiar composição de…</option>
            {regionais.filter((r) => r.id !== reg && p.composicao[r.id]).map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
          </Selecao>
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Serviços incluídos ({comp.servicos.length}) — na ordem da proposta</p>
            <ul className="space-y-1.5">
              {comp.servicos.map((it, i) => (
                <li key={it.servico} className="flex flex-col gap-1.5 rounded-lg border border-slate-200 p-2 sm:flex-row sm:items-center">
                  <span className="flex-1 text-sm">{nomeServ.get(it.servico) ?? it.servico}</span>
                  <Entrada value={it.detalhe ?? ""} placeholder="Detalhe (opcional)" className="py-1.5 sm:w-52"
                    onChange={(e) => setComp({ ...comp, servicos: comp.servicos.map((x, k) => (k === i ? { ...x, detalhe: e.target.value } : x)) })} />
                  <div className="flex gap-1">
                    <button className="rounded px-2 text-slate-500 hover:bg-slate-100" onClick={() => mover(i, -1)} aria-label="Subir">↑</button>
                    <button className="rounded px-2 text-slate-500 hover:bg-slate-100" onClick={() => mover(i, 1)} aria-label="Descer">↓</button>
                    <button className="rounded px-2 text-red-600 hover:bg-red-50" onClick={() => setComp({ ...comp, servicos: comp.servicos.filter((_, k) => k !== i) })} aria-label="Remover">✕</button>
                  </div>
                </li>
              ))}
            </ul>
            {fora.length > 0 && (
              <Selecao value="" className="mt-2" onChange={(e) => e.target.value && setComp({ ...comp, servicos: [...comp.servicos, { servico: e.target.value }] })}>
                <option value="">+ Incluir serviço…</option>
                {fora.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
              </Selecao>
            )}
          </div>
          <div className="lg:col-span-2">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Adicionais oferecidos</p>
            <ul className="space-y-1.5">
              {adicionais.map((a) => {
                const item = comp.adicionais.find((x) => x.adicional === a.id);
                const chave = `${reg}|${a.id}`;
                return (
                  <li key={a.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2">
                    <input type="checkbox" className="h-4 w-4 accent-marca-700" checked={!!item}
                      onChange={(e) => setComp({ ...comp, adicionais: e.target.checked
                        ? [...comp.adicionais, { adicional: a.id, preco_centavos: a.preco_centavos }]
                        : comp.adicionais.filter((x) => x.adicional !== a.id) })} />
                    <span className="flex-1 text-sm">{a.nome}</span>
                    {item && (
                      <Entrada className="w-24 py-1.5 text-right" inputMode="numeric"
                        value={precos[chave] ?? (mascaraDinheiro(String(item.preco_centavos)) || "0,00")}
                        onChange={(e) => { setPrecos({ ...precos, [chave]: mascaraDinheiro(e.target.value) || "0,00" }); s.limpar(); }} />
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </Cartao>
      <div className="flex justify-end"><BarraSalvar {...s} rotulo={novo ? "Criar plano" : "Salvar plano"} onSalvar={salvar} /></div>
      {novo && <p className="text-right text-xs text-slate-500">Depois de criar, informe a mensalidade do plano nas faixas em Tabelas de preços.</p>}
    </div>
  );
}
