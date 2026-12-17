"use client";
import { useState } from "react";
import { BarraSalvar, useSalvar } from "@/components/salvar";
import { Cartao, Entrada, Selecao } from "@/components/ui";
import type { Base, Regional } from "@/lib/cotacao/tipos";
import { salvarBase } from "@/lib/configuracao";

export function EditorBases({ bases, regionais }: { bases: Base[]; regionais: Regional[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {bases.map((b) => <Linha key={b.id} inicial={b} regionais={regionais} />)}
      <Linha key={`nova-${bases.length}`} inicial={{ id: "", nome: "", publico: "interno", regionais: [] }} regionais={regionais} nova />
    </div>
  );
}

function Linha({ inicial, regionais, nova = false }: { inicial: Base; regionais: Regional[]; nova?: boolean }) {
  const [b, setB] = useState(inicial);
  const s = useSalvar();
  return (
    <Cartao className="p-5">
      <div className="flex gap-2">
        <Entrada value={b.nome} onChange={(e) => { setB({ ...b, nome: e.target.value }); s.limpar(); }} placeholder={nova ? "Nova base…" : ""} className="font-semibold" />
        <Selecao value={b.publico ?? "interno"} onChange={(e) => { setB({ ...b, publico: e.target.value }); s.limpar(); }} className="w-32">
          <option value="interno">Interno</option>
          <option value="externo">Externo</option>
        </Selecao>
      </div>
      <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Regionais atendidas</p>
      <div className="grid grid-cols-2 gap-1.5">
        {regionais.map((r) => (
          <label key={r.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-marca-700" checked={b.regionais.includes(r.id)}
              onChange={(e) => { setB({ ...b, regionais: e.target.checked ? [...b.regionais, r.id] : b.regionais.filter((x) => x !== r.id) }); s.limpar(); }} />
            {r.nome}
          </label>
        ))}
      </div>
      <div className="mt-4">
        <BarraSalvar {...s} rotulo={nova ? "Criar base" : "Salvar"} onSalvar={() => s.executar(() => salvarBase(b, nova), () => nova && setB(inicial))} />
      </div>
    </Cartao>
  );
}
