import Link from "next/link";
import { Cabecalho, Cartao, Selo } from "@/components/ui";
import { carregarConfiguracao } from "@/lib/dados";
import { dataBr, hojeBrasilia, reais } from "@/lib/formato";

export const metadata = { title: "Tabelas de preços" };

export default async function Pagina() {
  const c = await carregarConfiguracao();
  const hoje = hojeBrasilia();
  const nomeReg = Object.fromEntries(c.regionais.map((r) => [r.id, r.nome]));
  return (
    <>
      <Cabecalho titulo="Tabelas de preços" descricao="Cada regional tem tabelas com vigência. Na cotação vale a tabela vigente na data; se duas servirem, a que começou por último." />
      <Cartao className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Tabela</th><th className="px-4 py-3">Regional</th><th className="px-4 py-3">Vigência</th><th className="px-4 py-3">Faixas</th><th className="px-4 py-3">Adesão padrão</th><th className="px-4 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {c.tabelas.map((t) => {
                const vigente = t.vigente_de <= hoje && (!t.vigente_ate || hoje <= t.vigente_ate);
                return (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-semibold">{t.nome}</td>
                    <td className="px-4 py-3">{nomeReg[t.regional]}</td>
                    <td className="px-4 py-3">
                      {dataBr(t.vigente_de)} a {t.vigente_ate ? dataBr(t.vigente_ate) : "sem fim"}{" "}
                      {vigente ? <Selo cor="verde">Vigente</Selo> : t.vigente_de > hoje ? <Selo cor="azul">Futura</Selo> : <Selo>Encerrada</Selo>}
                    </td>
                    <td className="px-4 py-3">{t.faixas.length}</td>
                    <td className="px-4 py-3">{reais(t.adesao_padrao_centavos)}</td>
                    <td className="px-4 py-3 text-right"><Link href={`/configuracao/tabelas/${t.id}`} className="font-semibold text-marca-700 hover:underline">Editar</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Cartao>
    </>
  );
}
