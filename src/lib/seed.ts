import "server-only";
import dadosJson from "../../docs/dados.json";
import { db } from "./supabase/admin";
import type { Dados } from "./cotacao/tipos";

const dados = dadosJson as unknown as Dados;

export const USUARIOS_DE_TESTE = [
  { email: "admin@rumo.app", senha: "Rumo@2026", nome: "Ana Admin", papel: "admin", base_id: "ligados-internos", whatsapp: "11999990001" },
  { email: "vendedor@rumo.app", senha: "Rumo@2026", nome: "Victor Vendedor", papel: "vendedor", base_id: "ligados-internos", whatsapp: "11999990002" },
] as const;

let pronto = false;

/**
 * Carrega o dados.json no banco se ele estiver vazio, e cria os usuários de
 * teste. Roda no primeiro acesso (tela de login): o avaliador cota assim que
 * abre, sem configurar nada. Idempotente.
 */
export async function garantirCarga(): Promise<void> {
  if (pronto) return;
  const c = db();
  // Olha a última tabela da carga: se uma carga anterior parou no meio, completa (upsert é idempotente).
  const { count, error } = await c.from("tabelas").select("id", { count: "exact", head: true });
  if (error) throw new Error(`Não foi possível acessar o banco: ${error.message}. Confira as variáveis de ambiente e se o supabase/schema.sql foi aplicado.`);

  if (!count) {
    const passos: [string, object[]][] = [
      ["regionais", dados.regionais],
      ["bases", dados.bases],
      ["categorias", dados.categorias],
      ["servicos", dados.servicos],
      ["adicionais", dados.adicionais],
      ["planos", dados.planos],
      ["listas_veiculos", Object.entries(dados.listas_de_veiculos).map(([id, d]) => ({ id, dados: d }))],
      ["tabelas", dados.tabelas],
    ];
    for (const [tabela, linhas] of passos) {
      const { error: e } = await c.from(tabela).upsert(linhas);
      if (e) throw new Error(`Carga de ${tabela}: ${e.message}`);
    }
  }

  const { count: perfis } = await c.from("perfis").select("id", { count: "exact", head: true });
  if (!perfis) {
    for (const u of USUARIOS_DE_TESTE) {
      let id: string | undefined;
      const criado = await c.auth.admin.createUser({ email: u.email, password: u.senha, email_confirm: true });
      if (criado.data.user) id = criado.data.user.id;
      else {
        const lista = await c.auth.admin.listUsers({ perPage: 1000 });
        id = lista.data.users.find((x) => x.email === u.email)?.id;
      }
      if (!id) throw new Error(`Não consegui criar ${u.email}: ${criado.error?.message}`);
      const { error: e } = await c.from("perfis").upsert({
        id, nome: u.nome, email: u.email, papel: u.papel, base_id: u.base_id, whatsapp: u.whatsapp,
      });
      if (e) throw new Error(`Perfil ${u.email}: ${e.message}`);
    }
  }
  pronto = true;
}
