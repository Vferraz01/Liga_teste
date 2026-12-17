import { redirect } from "next/navigation";
import { Aviso, Logo } from "@/components/ui";
import { sessaoAtual } from "@/lib/auth";
import { garantirCarga, USUARIOS_DE_TESTE } from "@/lib/seed";
import { FormLogin } from "./form";

export const metadata = { title: "Entrar" };

export default async function PaginaLogin() {
  let erroCarga: string | null = null;
  try {
    await garantirCarga();
  } catch (e) {
    erroCarga = e instanceof Error ? e.message : String(e);
  }
  if (!erroCarga && (await sessaoAtual())) redirect("/");

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-marca-800 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo claro />
        <div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Do cliente à proposta <span className="text-destaque">em poucos minutos.</span>
          </h1>
          <p className="mt-4 max-w-md text-marca-100">
            Cadastre o cliente e o veículo, compare os planos com as tabelas vigentes e envie uma proposta pelo WhatsApp.
          </p>
        </div>
        <p className="text-xs text-marca-200">Rumo Proteção Veicular · Cotações</p>
        <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full border-[28px] border-destaque/30" />
      </section>
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h2 className="text-2xl font-bold tracking-tight">Entrar</h2>
          <p className="mb-6 mt-1 text-sm text-slate-600">Use seu e-mail e senha da Rumo.</p>
          {erroCarga ? <Aviso tipo="erro">Sistema indisponível: {erroCarga}</Aviso> : <FormLogin />}
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
            <p className="mb-2 font-semibold text-slate-800">Acessos de teste</p>
            {USUARIOS_DE_TESTE.map((u) => (
              <p key={u.email}>
                <span className="font-medium capitalize">{u.papel}</span>: {u.email} · {u.senha}
              </p>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
