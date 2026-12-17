import Link from "next/link";
import { Logo } from "@/components/ui";

export default function NaoEncontrado() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <Logo />
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <p className="text-sm text-slate-600">O link pode estar errado ou a proposta não existe mais.</p>
      <Link href="/" className="font-semibold text-marca-700 hover:underline">Voltar ao início</Link>
    </main>
  );
}
