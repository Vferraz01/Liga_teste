"use client";
import { Logo } from "@/components/ui";

export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <Logo />
      <h1 className="text-2xl font-bold">Algo deu errado</h1>
      <p className="max-w-md text-sm text-slate-600">{error.digest ? `Código ${error.digest}. ` : ""}Tente de novo; se continuar, avise o administrador.</p>
      <button onClick={reset} className="rounded-lg bg-marca-700 px-4 py-2 text-sm font-semibold text-white">Tentar de novo</button>
    </main>
  );
}
