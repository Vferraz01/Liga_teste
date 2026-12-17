import { Cabecalho } from "@/components/ui";
import { carregarConfiguracao } from "@/lib/dados";
import { EditorPlanos } from "./editor";

export const metadata = { title: "Planos" };

export default async function Pagina() {
  const c = await carregarConfiguracao();
  return (
    <>
      <Cabecalho titulo="Planos" descricao="O que cada plano inclui em cada regional e os adicionais que oferece, com o preço de cada um." />
      <EditorPlanos planos={c.planos} regionais={c.regionais} servicos={c.servicos} adicionais={c.adicionais} />
    </>
  );
}
