"use client";
import { useState } from "react";
import { BarraSalvar, useSalvar } from "@/components/salvar";
import { Campo, Cartao, Entrada } from "@/components/ui";
import type { Adicional } from "@/lib/cotacao/tipos";
import { salvarAdicional } from "@/lib/configuracao";
import { mascaraDinheiro, paraCentavos } from "@/lib/formato";

export function EditorAdicionais({ adicionais }: { adicionais: Adicional[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {adicionais.map((a) => <Linha key={a.id} inicial={a} todos={adicionais} />)}
      <Linha key={`novo-${adicionais.length}`} inicial={{ id: "", nome: "", preco_centavos: 0, conflita_com: [] }} todos={adicionais} novo />
    </div>
  );
}

function Linha({ inicial, todos, novo = false }: { inicial: Adicional; todos: Adicional[]; novo?: boolean }) {
  const [a, setA] = useState(inicial);
  const [preco, setPreco] = useState(mascaraDinheiro(String(inicial.preco_centavos)) || "0,00");
  const s = useSalvar();
  const outros = todos.filter((o) => o.id !== a.id);
  return (
    <Cartao className="p-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Campo rotulo="Nome" className="sm:col-span-2">
          <Entrada value={a.nome} onChange={(e) => { setA({ ...a, nome: e.target.value }); s.limpar(); }} placeholder={novo ? "Novo adicional…" : ""} />
        </Campo>
        <Campo rotulo="Preço (R$/mês)">
          <Entrada value={preco} onChange={(e) => { setPreco(mascaraDinheiro(e.target.value) || "0,00"); s.limpar(); }} inputMode="numeric" />
        </Campo>
      </div>
      {outros.length > 0 && (
        <>
          <p className="mb-1.5 mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Não pode ir junto com</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {outros.map((o) => (
              <label key={o.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-marca-700" checked={a.conflita_com.includes(o.id)}
                  onChange={(e) => { setA({ ...a, conflita_com: e.target.checked ? [...a.conflita_com, o.id] : a.conflita_com.filter((x) => x !== o.id) }); s.limpar(); }} />
                {o.nome}
              </label>
            ))}
          </div>
        </>
      )}
      <div className="mt-4">
        <BarraSalvar {...s} rotulo={novo ? "Criar adicional" : "Salvar"}
          onSalvar={() => s.executar(() => salvarAdicional({ ...a, preco_centavos: paraCentavos(preco) ?? -1 }, novo), () => { if (novo) { setA(inicial); setPreco("0,00"); } })} />
      </div>
    </Cartao>
  );
}
