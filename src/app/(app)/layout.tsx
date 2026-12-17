import { Menu } from "@/components/menu";
import { exigirLogin } from "@/lib/auth";
import { sair } from "../login/actions";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const eu = await exigirLogin();
  const grupos = [
    { itens: [{ href: "/", nome: "Início" }] },
    { titulo: "Negociações", itens: [{ href: "/negociacoes", nome: "Funil" }, { href: "/negociacoes/nova", nome: "Nova negociação" }] },
    { titulo: "Cotações", itens: [{ href: "/cotacoes", nome: "Histórico e propostas" }] },
  ];
  if (eu.papel === "admin") {
    grupos.push({
      titulo: "Configuração",
      itens: [
        { href: "/configuracao/regionais", nome: "Regionais" },
        { href: "/configuracao/bases", nome: "Bases" },
        { href: "/configuracao/servicos", nome: "Serviços" },
        { href: "/configuracao/adicionais", nome: "Adicionais" },
        { href: "/configuracao/planos", nome: "Planos" },
        { href: "/configuracao/tabelas", nome: "Tabelas de preços" },
        { href: "/configuracao/usuarios", nome: "Usuários" },
      ],
    });
  }
  return (
    <div className="min-h-screen">
      <Menu grupos={grupos} usuario={eu.nome} papel={eu.papel} sair={sair} />
      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
