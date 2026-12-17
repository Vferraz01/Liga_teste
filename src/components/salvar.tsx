"use client";
import { useState, useTransition } from "react";
import { Botao } from "./ui";

type R = { ok: true } | { ok: false; erro: string };

/** Botão de salvar com estado e mensagem de retorno. */
export function useSalvar() {
  const [pendente, iniciar] = useTransition();
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  function executar(acao: () => Promise<R>, depois?: () => void) {
    setMsg(null);
    iniciar(async () => {
      try {
        const r = await acao();
        if (r.ok) { setMsg({ tipo: "ok", texto: "Salvo" }); depois?.(); }
        else setMsg({ tipo: "erro", texto: r.erro });
      } catch (e) {
        setMsg({ tipo: "erro", texto: e instanceof Error ? e.message : "Erro ao salvar" });
      }
    });
  }
  return { pendente, msg, executar, limpar: () => setMsg(null) };
}

export function BarraSalvar({ pendente, msg, onSalvar, rotulo = "Salvar", sujo = true }: {
  pendente: boolean; msg: { tipo: "ok" | "erro"; texto: string } | null; onSalvar: () => void; rotulo?: string; sujo?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Botao type="button" onClick={onSalvar} disabled={pendente || !sujo} className="px-3 py-2">{pendente ? "Salvando…" : rotulo}</Botao>
      {msg && <span className={msg.tipo === "ok" ? "text-sm font-medium text-emerald-700" : "text-sm font-medium text-red-700"}>{msg.texto}</span>}
    </div>
  );
}
