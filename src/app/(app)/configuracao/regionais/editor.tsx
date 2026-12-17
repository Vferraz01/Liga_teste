"use client";
import { useState } from "react";
import { BarraSalvar, useSalvar } from "@/components/salvar";
import { Cartao, cx, Entrada } from "@/components/ui";
import type { Regional } from "@/lib/cotacao/tipos";
import { salvarRegional } from "@/lib/configuracao";
import { UFS } from "@/lib/formato";

export function EditorRegionais({ regionais }: { regionais: Regional[] }) {
  return (
    <div className="space-y-4">
      {regionais.map((r) => <Linha key={r.id} inicial={r} todas={regionais} />)}
      <Linha key={`nova-${regionais.length}`} inicial={{ id: "", nome: "", ufs: [] }} todas={regionais} nova />
    </div>
  );
}

function Linha({ inicial, todas, nova = false }: { inicial: Regional; todas: Regional[]; nova?: boolean }) {
  const [r, setR] = useState(inicial);
  const s = useSalvar();
  const dona = (uf: string) => todas.find((o) => o.id !== r.id && o.ufs.includes(uf))?.nome;
  return (
    <Cartao className="p-5">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Entrada value={r.nome} onChange={(e) => { setR({ ...r, nome: e.target.value }); s.limpar(); }} placeholder={nova ? "Nova regional…" : ""} className="max-w-xs font-semibold" />
        {!nova && <span className="text-xs text-slate-500">id: {r.id}</span>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {UFS.map((uf) => {
          const ativo = r.ufs.includes(uf);
          const outra = dona(uf);
          return (
            <button key={uf} type="button" title={outra ? `Em ${outra}` : undefined}
              onClick={() => { setR({ ...r, ufs: ativo ? r.ufs.filter((x) => x !== uf) : [...r.ufs, uf] }); s.limpar(); }}
              className={cx("w-11 rounded-md border py-1 text-xs font-semibold",
                ativo ? "border-marca-700 bg-marca-700 text-white" : outra ? "border-slate-200 bg-slate-50 text-slate-300" : "border-slate-300 bg-white text-slate-700 hover:border-marca-500")}>
              {uf}
            </button>
          );
        })}
      </div>
      <div className="mt-4">
        <BarraSalvar {...s} rotulo={nova ? "Criar regional" : "Salvar"} onSalvar={() => s.executar(() => salvarRegional(r, nova), () => nova && setR(inicial))} />
      </div>
    </Cartao>
  );
}
