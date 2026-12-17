"use client";
import { useState } from "react";
import { BarraSalvar, useSalvar } from "@/components/salvar";
import { Cartao, Entrada } from "@/components/ui";
import type { Servico } from "@/lib/cotacao/tipos";
import { salvarServico } from "@/lib/configuracao";

export function EditorServicos({ servicos }: { servicos: Servico[] }) {
  return (
    <Cartao className="divide-y divide-slate-100">
      <Linha key={`novo-${servicos.length}`} inicial={{ id: "", nome: "", tipo: "", descricao: "" }} novo />
      {servicos.map((s) => <Linha key={s.id} inicial={s} />)}
    </Cartao>
  );
}

function Linha({ inicial, novo = false }: { inicial: Servico; novo?: boolean }) {
  const [v, setV] = useState(inicial);
  const s = useSalvar();
  return (
    <div className="flex flex-col gap-2 p-4 md:flex-row md:items-center">
      <Entrada value={v.nome} onChange={(e) => { setV({ ...v, nome: e.target.value }); s.limpar(); }} placeholder={novo ? "Novo serviço…" : ""} className="md:flex-1" />
      <Entrada value={v.descricao ?? ""} onChange={(e) => { setV({ ...v, descricao: e.target.value }); s.limpar(); }} placeholder="Descrição (opcional)" className="md:flex-1" />
      <Entrada value={v.tipo ?? ""} onChange={(e) => { setV({ ...v, tipo: e.target.value }); s.limpar(); }} placeholder="Tipo (ex.: assistencia)" className="md:w-48" />
      <BarraSalvar {...s} rotulo={novo ? "Criar" : "Salvar"} onSalvar={() => s.executar(() => salvarServico(v, novo), () => novo && setV(inicial))} />
    </div>
  );
}
