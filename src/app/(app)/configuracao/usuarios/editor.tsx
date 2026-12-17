"use client";
import { useState } from "react";
import { BarraSalvar, useSalvar } from "@/components/salvar";
import { Campo, Cartao, Entrada, Selecao, Selo } from "@/components/ui";
import { salvarUsuario, type UsuarioForm } from "@/lib/configuracao";
import { mascaraCelular } from "@/lib/formato";

type Op = { id: string; nome: string };

export function EditorUsuarios({ usuarios, bases, euId }: { usuarios: UsuarioForm[]; bases: Op[]; euId: string }) {
  const vazio: UsuarioForm = { nome: "", email: "", senha: "", papel: "vendedor", base_id: bases[0]?.id ?? "", whatsapp: "", ativo: true };
  return (
    <div className="space-y-4">
      <Linha key={`novo-${usuarios.length}`} inicial={vazio} bases={bases} novo />
      {usuarios.map((u) => <Linha key={u.id} inicial={{ ...u, senha: "", whatsapp: mascaraCelular(u.whatsapp ?? "") }} bases={bases} eu={u.id === euId} />)}
    </div>
  );
}

function Linha({ inicial, bases, novo = false, eu = false }: { inicial: UsuarioForm; bases: Op[]; novo?: boolean; eu?: boolean }) {
  const [u, setU] = useState(inicial);
  const s = useSalvar();
  const set = (p: Partial<UsuarioForm>) => { setU({ ...u, ...p }); s.limpar(); };
  return (
    <Cartao className="p-5">
      <div className="mb-3 flex items-center gap-2">
        <p className="font-semibold">{novo ? "Novo usuário" : u.nome}</p>
        {!novo && <Selo cor={u.ativo ? "verde" : "cinza"}>{u.ativo ? "Ativo" : "Inativo"}</Selo>}
        {eu && <Selo cor="marca">Você</Selo>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <Campo rotulo="Nome" className="lg:col-span-2"><Entrada value={u.nome} onChange={(e) => set({ nome: e.target.value })} /></Campo>
        <Campo rotulo="E-mail" className="lg:col-span-2"><Entrada type="email" value={u.email} disabled={!novo} onChange={(e) => set({ email: e.target.value })} /></Campo>
        <Campo rotulo={novo ? "Senha" : "Nova senha"} ajuda={novo ? "Mínimo 8 caracteres" : "Vazio = mantém"} className="lg:col-span-2">
          <Entrada type="password" value={u.senha ?? ""} autoComplete="new-password" onChange={(e) => set({ senha: e.target.value })} />
        </Campo>
        <Campo rotulo="Perfil" className="lg:col-span-2">
          <Selecao value={u.papel} onChange={(e) => set({ papel: e.target.value as UsuarioForm["papel"] })}>
            <option value="vendedor">Vendedor</option><option value="admin">Administrador</option>
          </Selecao>
        </Campo>
        <Campo rotulo="Base" className="lg:col-span-2">
          <Selecao value={u.base_id ?? ""} onChange={(e) => set({ base_id: e.target.value })}>
            {bases.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
          </Selecao>
        </Campo>
        <Campo rotulo="WhatsApp" ajuda="Aparece na proposta" className="lg:col-span-2">
          <Entrada value={u.whatsapp ?? ""} inputMode="tel" onChange={(e) => set({ whatsapp: mascaraCelular(e.target.value) })} />
        </Campo>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        {!novo ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-marca-700" checked={u.ativo} onChange={(e) => set({ ativo: e.target.checked })} />
            Pode entrar no sistema
          </label>
        ) : <span />}
        <BarraSalvar {...s} rotulo={novo ? "Criar usuário" : "Salvar"} onSalvar={() => s.executar(() => salvarUsuario(u), () => novo ? setU(inicial) : setU({ ...u, senha: "" }))} />
      </div>
    </Cartao>
  );
}
