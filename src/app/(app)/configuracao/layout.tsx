import { exigirAdmin } from "@/lib/auth";

export default async function LayoutConfig({ children }: { children: React.ReactNode }) {
  await exigirAdmin(); // sem perfil de administrador, volta para o início
  return children;
}
