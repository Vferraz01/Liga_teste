import { Cabecalho } from "@/components/ui";
import { carregarConfiguracao } from "@/lib/dados";
import { EditorRegionais } from "./editor";

export const metadata = { title: "Regionais" };

export default async function Pagina() {
  const { regionais } = await carregarConfiguracao();
  return (
    <>
      <Cabecalho titulo="Regionais" descricao="Os estados de cada regional. A regional da cotação sai do estado onde o veículo circula; cada estado pertence a uma regional só." />
      <EditorRegionais regionais={regionais} />
    </>
  );
}
