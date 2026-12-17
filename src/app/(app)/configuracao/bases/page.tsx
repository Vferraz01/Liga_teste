import { Cabecalho } from "@/components/ui";
import { carregarConfiguracao } from "@/lib/dados";
import { EditorBases } from "./editor";

export const metadata = { title: "Bases" };

export default async function Pagina() {
  const { bases, regionais } = await carregarConfiguracao();
  return (
    <>
      <Cabecalho titulo="Bases" descricao="As equipes de venda e as regionais que cada uma atende. A base só cota veículos de regionais habilitadas." />
      <EditorBases bases={bases} regionais={regionais} />
    </>
  );
}
