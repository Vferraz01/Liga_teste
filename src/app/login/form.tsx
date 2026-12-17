"use client";
import { useActionState } from "react";
import { entrar } from "./actions";
import { Aviso, Botao, Campo, Entrada } from "@/components/ui";

export function FormLogin() {
  const [estado, acao, enviando] = useActionState(entrar, undefined);
  return (
    <form action={acao} className="space-y-4">
      <Campo rotulo="E-mail">
        <Entrada name="email" type="email" autoComplete="username" required placeholder="voce@rumo.app" />
      </Campo>
      <Campo rotulo="Senha">
        <Entrada name="senha" type="password" autoComplete="current-password" required />
      </Campo>
      {estado?.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Botao type="submit" className="w-full" disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </Botao>
    </form>
  );
}
