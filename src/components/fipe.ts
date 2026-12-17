// Cliente da API pública da FIPE (sem chave, com limite de uso).
// Chamado do navegador; se recusar, o vendedor digita os dados à mão.
const BASE = "https://fipe.parallelum.com.br/api/v2";

export type TipoFipe = "cars" | "motorcycles" | "trucks";
export const TIPO_FIPE: Record<string, TipoFipe> = { carro: "cars", moto: "motorcycles", caminhao: "trucks" };

export interface Opcao { code: string; name: string }
export interface Preco { brand: string; model: string; modelYear: number; price: string; codeFipe: string; referenceMonth: string; fuel: string }

async function get<T>(caminho: string): Promise<T> {
  const r = await fetch(`${BASE}${caminho}`);
  if (r.status === 429) throw new Error("A FIPE recusou por excesso de consultas. Tente de novo em instantes ou digite os dados à mão.");
  if (!r.ok) throw new Error(`A FIPE não respondeu (${r.status}). Digite os dados à mão.`);
  return r.json() as Promise<T>;
}

export const fipe = {
  marcas: (t: TipoFipe) => get<Opcao[]>(`/${t}/brands`),
  modelos: (t: TipoFipe, marca: string) => get<Opcao[]>(`/${t}/brands/${marca}/models`),
  anos: (t: TipoFipe, marca: string, modelo: string) => get<Opcao[]>(`/${t}/brands/${marca}/models/${modelo}/years`),
  preco: (t: TipoFipe, marca: string, modelo: string, ano: string) => get<Preco>(`/${t}/brands/${marca}/models/${modelo}/years/${ano}`),
};
