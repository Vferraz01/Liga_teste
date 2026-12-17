"use client";
import { useState, useTransition } from "react";
import { cx } from "./ui";
import { ETAPAS, linkWhatsapp, type Etapa } from "@/lib/formato";
import { moverEtapa } from "@/lib/negociacoes";

export function SeletorEtapa({ id, etapa, compacto = false }: { id: string; etapa: string; compacto?: boolean }) {
  const [atual, setAtual] = useState(etapa);
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  function mudar(nova: Etapa) {
    const anterior = atual;
    setAtual(nova);
    setErro(null);
    iniciar(async () => {
      const r = await moverEtapa(id, nova);
      if (!r.ok) { setAtual(anterior); setErro(r.erro); }
    });
  }
  if (compacto) {
    return (
      <select value={atual} disabled={pendente} onChange={(e) => mudar(e.target.value as Etapa)} aria-label="Mover etapa"
        className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700">
        {ETAPAS.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
      </select>
    );
  }
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {ETAPAS.map((e) => (
          <button key={e.id} type="button" disabled={pendente} onClick={() => mudar(e.id)}
            className={cx("rounded-full border px-3 py-1.5 text-xs font-semibold transition",
              atual === e.id ? "border-marca-700 bg-marca-700 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-marca-500")}>
            {e.nome}
          </button>
        ))}
      </div>
      {erro && <p className="mt-1 text-xs text-red-600">{erro}</p>}
    </div>
  );
}

export function EnviarWhatsapp({ celular, token, nome, className }: { celular: string; token: string; nome: string; className?: string }) {
  return (
    <button type="button" className={className}
      onClick={() => {
        const link = `${location.origin}/p/${token}`;
        const texto = `Olá, ${nome.split(" ")[0]}! Segue sua proposta de proteção veicular da Rumo: ${link}`;
        window.open(linkWhatsapp(celular, texto), "_blank");
      }}>
      Enviar no WhatsApp
    </button>
  );
}
