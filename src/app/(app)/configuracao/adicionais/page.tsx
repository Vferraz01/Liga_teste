import { Cabecalho } from "@/components/ui";
import { carregarConfiguracao } from "@/lib/dados";
import { EditorAdicionais } from "./editor";

export const metadata = { title: "Adicionais" };

export default async function Pagina() {
  const { adicionais } = await carregarConfiguracao();
  return (
    <>
      <Cabecalho titulo="Adicionais" descricao="Serviços extras com preço próprio. O preço de catálogo é a sugestão; o preço cobrado em cada plano e regional fica em Planos." />
      <EditorAdicionais adicionais={adicionais} />
    </>
  );
}
