import { Cabecalho } from "@/components/ui";
import { FormNovaNegociacao } from "./form";

export const metadata = { title: "Nova negociação" };

export default function PaginaNova() {
  return (
    <>
      <Cabecalho titulo="Nova negociação" descricao="Cadastre o cliente e o veículo. Em seguida você cota os planos." />
      <FormNovaNegociacao />
    </>
  );
}
