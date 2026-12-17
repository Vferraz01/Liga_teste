// Kit visual mínimo e consistente usado em todas as telas.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const variantes = {
  primario: "bg-marca-700 text-white hover:bg-marca-800 shadow-sm",
  secundario: "bg-white text-tinta border border-slate-300 hover:bg-slate-50",
  fantasma: "text-marca-700 hover:bg-marca-50",
  perigo: "bg-white text-red-700 border border-red-200 hover:bg-red-50",
  destaque: "bg-destaque text-tinta hover:brightness-95 shadow-sm",
};
type Variante = keyof typeof variantes;

const baseBotao =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-500 focus-visible:ring-offset-2";

export function Botao({ variante = "primario", className, ...p }: ComponentProps<"button"> & { variante?: Variante }) {
  return <button className={cx(baseBotao, variantes[variante], className)} {...p} />;
}

export function BotaoLink({ variante = "primario", className, ...p }: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={cx(baseBotao, variantes[variante], className)} {...p} />;
}

export function Cartao({ className, ...p }: ComponentProps<"div">) {
  return <div className={cx("rounded-2xl border border-slate-200 bg-white shadow-sm", className)} {...p} />;
}

export function Cabecalho({ titulo, descricao, acoes }: { titulo: string; descricao?: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-tinta">{titulo}</h1>
        {descricao && <p className="mt-1 text-sm text-slate-600">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}

export function Campo({ rotulo, erro, ajuda, children, className }: { rotulo: string; erro?: string; ajuda?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{rotulo}</span>
      {children}
      {erro ? <span className="mt-1 block text-xs text-red-600">{erro}</span> : ajuda ? <span className="mt-1 block text-xs text-slate-500">{ajuda}</span> : null}
    </label>
  );
}

const baseInput =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-tinta placeholder:text-slate-400 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-100 disabled:bg-slate-100";

export function Entrada({ className, ...p }: ComponentProps<"input">) {
  return <input className={cx(baseInput, className)} {...p} />;
}

export function Selecao({ className, ...p }: ComponentProps<"select">) {
  return <select className={cx(baseInput, className)} {...p} />;
}

const cores = {
  cinza: "bg-slate-100 text-slate-700",
  marca: "bg-marca-100 text-marca-800",
  ambar: "bg-destaque-100 text-amber-800",
  verde: "bg-emerald-100 text-emerald-800",
  vermelho: "bg-red-100 text-red-800",
  azul: "bg-sky-100 text-sky-800",
};
export function Selo({ cor = "cinza", children }: { cor?: keyof typeof cores; children: ReactNode }) {
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", cores[cor])}>{children}</span>;
}

export function corEtapa(etapa: string): keyof typeof cores {
  return ({ novo_lead: "azul", cotacao: "marca", em_negociacao: "ambar", venda: "verde", perdida: "vermelho" } as const)[etapa as "venda"] ?? "cinza";
}

export function Aviso({ tipo = "info", children }: { tipo?: "info" | "erro" | "ok" | "alerta"; children: ReactNode }) {
  const estilo = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    erro: "border-red-200 bg-red-50 text-red-800",
    ok: "border-emerald-200 bg-emerald-50 text-emerald-900",
    alerta: "border-amber-200 bg-amber-50 text-amber-900",
  }[tipo];
  return <div className={cx("rounded-xl border px-4 py-3 text-sm", estilo)}>{children}</div>;
}

export function Vazio({ titulo, texto, acao }: { titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <p className="font-semibold text-tinta">{titulo}</p>
      {texto && <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{texto}</p>}
      {acao && <div className="mt-4 flex justify-center">{acao}</div>}
    </div>
  );
}

export function Logo({ claro = false, compacto = false }: { claro?: boolean; compacto?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="9" fill={claro ? "#ffffff" : "#0f5f5a"} />
        <path d="M9 22.5V9.5h7.2a4.3 4.3 0 0 1 0 8.6H12" fill="none" stroke={claro ? "#0f5f5a" : "#ffffff"} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16.5 18.1 22.5 23" stroke="#f5a524" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      {!compacto && (
        <span className={cx("leading-tight", claro ? "text-white" : "text-tinta")}>
          <span className="block text-base font-extrabold tracking-tight">Rumo</span>
          <span className={cx("block text-[10px] font-semibold uppercase tracking-[0.14em]", claro ? "text-marca-100" : "text-marca-700")}>Proteção Veicular</span>
        </span>
      )}
    </span>
  );
}

export { cx };
