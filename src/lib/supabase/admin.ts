import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { envPublico } from "./env";

let cache: SupabaseClient | null = null;

/**
 * Cliente com a chave secreta. Só roda no servidor ("server-only"), e só
 * depois de o código conferir o login e o perfil (src/lib/auth.ts).
 * O RLS das tabelas não tem policies: sem esta chave ninguém lê nada.
 */
export function db(): SupabaseClient {
  if (cache) return cache;
  const { url } = envPublico();
  const secreta = process.env.SUPABASE_SECRET_KEY;
  if (!secreta) throw new Error("Configure SUPABASE_SECRET_KEY (veja .env.example)");
  cache = createClient(url, secreta, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      // Chaves novas (sb_secret_...) vão só no header apikey; o gateway do
      // Supabase gera o papel service_role a partir dela.
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (headers.get("Authorization") === `Bearer ${secreta}` && !secreta.startsWith("eyJ")) {
          headers.delete("Authorization");
        }
        return fetch(input, { ...init, headers, cache: "no-store" });
      },
    },
  });
  return cache;
}
