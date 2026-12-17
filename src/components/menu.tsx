"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cx, Logo } from "./ui";

type Item = { href: string; nome: string };
type Grupo = { titulo?: string; itens: Item[] };

export function Menu({ grupos, usuario, papel, sair }: { grupos: Grupo[]; usuario: string; papel: string; sair: () => Promise<void> }) {
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  // Ativo = o item de caminho mais específico que casa com a URL atual.
  const todos = grupos.flatMap((g) => g.itens.map((i) => i.href));
  const casa = (href: string) => (href === "/" ? caminho === "/" : caminho === href || caminho.startsWith(href + "/"));
  const maisEspecifico = todos.filter(casa).sort((a, b) => b.length - a.length)[0];
  const ativo = (href: string) => href === maisEspecifico;

  const conteudo = (
    <nav className="flex h-full flex-col gap-6 p-4">
      <Link href="/" className="px-2 pt-1" onClick={() => setAberto(false)}><Logo claro /></Link>
      <div className="flex-1 space-y-5 overflow-y-auto">
        {grupos.map((g, i) => (
          <div key={i}>
            {g.titulo && <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-marca-200/80">{g.titulo}</p>}
            {g.itens.map((it) => (
              <Link
                key={it.href}
                href={it.href}
                onClick={() => setAberto(false)}
                className={cx(
                  "block rounded-lg px-3 py-2 text-sm font-medium transition",
                  ativo(it.href) ? "bg-white/12 text-white ring-1 ring-white/15" : "text-marca-100 hover:bg-white/5 hover:text-white",
                )}
              >
                {it.nome}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="rounded-xl bg-white/5 p-3">
        <p className="truncate text-sm font-semibold text-white">{usuario}</p>
        <p className="text-xs capitalize text-marca-200">{papel === "admin" ? "Administrador" : "Vendedor"}</p>
        <form action={sair}>
          <button className="mt-2 text-xs font-semibold text-destaque hover:underline">Sair</button>
        </form>
      </div>
    </nav>
  );

  return (
    <>
      <aside className="nao-imprimir fixed inset-y-0 left-0 z-30 hidden w-64 bg-marca-900 lg:block">{conteudo}</aside>
      <header className="nao-imprimir sticky top-0 z-30 flex items-center justify-between bg-marca-900 px-4 py-3 lg:hidden">
        <Logo claro />
        <button onClick={() => setAberto(true)} className="rounded-lg p-2 text-white hover:bg-white/10" aria-label="Abrir menu">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
      </header>
      {aberto && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button className="absolute inset-0 bg-black/40" onClick={() => setAberto(false)} aria-label="Fechar menu" />
          <aside className="absolute inset-y-0 left-0 w-72 bg-marca-900">{conteudo}</aside>
        </div>
      )}
    </>
  );
}
