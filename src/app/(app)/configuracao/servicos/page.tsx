import { Cabecalho } from "@/components/ui";
import { carregarConfiguracao } from "@/lib/dados";
import { EditorServicos } from "./editor";

export const metadata = { title: "Serviços" };

export default async function Pagina() {
  const { servicos } = await carregarConfiguracao();
  return (
    <>
      <Cabecalho titulo="Serviços" descricao="O catálogo de serviços. O que cada plano inclui, em cada regional, se define em Planos." />
      <EditorServicos servicos={servicos} />
    </>
  );
}
