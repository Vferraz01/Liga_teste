"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { fipe, TIPO_FIPE, type Opcao } from "@/components/fipe";
import { Aviso, Botao, Campo, Cartao, Entrada, Selecao } from "@/components/ui";
import { mascaraCelular, mascaraDinheiro, mascaraPlaca, NOME_UF, paraCentavos, UFS } from "@/lib/formato";
import { criarNegociacao } from "@/lib/negociacoes";
import type { TipoVeiculo } from "@/lib/cotacao/tipos";

type Modo = "fipe" | "manual";

export function FormNovaNegociacao() {
  const router = useRouter();
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});

  const [nome, setNome] = useState("");
  const [celular, setCelular] = useState("");
  const [email, setEmail] = useState("");

  const [placa, setPlaca] = useState("");
  const [tipo, setTipo] = useState<TipoVeiculo>("carro");
  const [uf, setUf] = useState("");
  const [modo, setModo] = useState<Modo>("fipe");

  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [ano, setAno] = useState("");
  const [valor, setValor] = useState("");
  const [codigoFipe, setCodigoFipe] = useState<string | null>(null);

  // FIPE
  const [marcas, setMarcas] = useState<Opcao[]>([]);
  const [modelos, setModelos] = useState<Opcao[]>([]);
  const [anos, setAnos] = useState<Opcao[]>([]);
  const [selMarca, setSelMarca] = useState("");
  const [selModelo, setSelModelo] = useState("");
  const [selAno, setSelAno] = useState("");
  const [filtroModelo, setFiltroModelo] = useState("");
  const [carregando, setCarregando] = useState<string | null>("marcas");
  const [erroFipe, setErroFipe] = useState<string | null>(null);

  const t = TIPO_FIPE[tipo];

  function trocarTipo(novo: TipoVeiculo) {
    setTipo(novo);
    setMarcas([]); setModelos([]); setAnos([]); setSelMarca(""); setSelModelo(""); setSelAno("");
    setMarca(""); setModelo(""); setAno(""); setValor(""); setCodigoFipe(null);
    setCarregando("marcas"); setErroFipe(null);
  }

  useEffect(() => {
    if (modo !== "fipe") return;
    let vivo = true;
    fipe.marcas(t)
      .then((m) => vivo && setMarcas(m))
      .catch((e) => vivo && setErroFipe(e.message))
      .finally(() => vivo && setCarregando(null));
    return () => { vivo = false; };
  }, [t, modo]);

  async function escolherMarca(code: string) {
    setSelMarca(code); setSelModelo(""); setSelAno(""); setModelos([]); setAnos([]); setFiltroModelo("");
    setMarca(marcas.find((m) => m.code === code)?.name ?? "");
    setModelo(""); setAno(""); setValor(""); setCodigoFipe(null);
    if (!code) return;
    setCarregando("modelos"); setErroFipe(null);
    try { setModelos(await fipe.modelos(t, code)); } catch (e) { setErroFipe((e as Error).message); } finally { setCarregando(null); }
  }

  async function escolherModelo(code: string) {
    setSelModelo(code); setSelAno(""); setAnos([]);
    setModelo(modelos.find((m) => m.code === code)?.name ?? "");
    setAno(""); setValor(""); setCodigoFipe(null);
    if (!code) return;
    setCarregando("anos"); setErroFipe(null);
    try { setAnos(await fipe.anos(t, selMarca, code)); } catch (e) { setErroFipe((e as Error).message); } finally { setCarregando(null); }
  }

  async function escolherAno(code: string) {
    setSelAno(code);
    if (!code) return;
    setCarregando("preço"); setErroFipe(null);
    try {
      const p = await fipe.preco(t, selMarca, selModelo, code);
      setMarca(p.brand); setModelo(p.model);
      setAno(String(p.modelYear >= 32000 ? new Date().getFullYear() : p.modelYear));
      const c = paraCentavos(p.price);
      setValor(c != null ? mascaraDinheiro(String(c)) : "");
      setCodigoFipe(p.codeFipe);
    } catch (e) { setErroFipe((e as Error).message); } finally { setCarregando(null); }
  }

  function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(null);
    iniciar(async () => {
      const r = await criarNegociacao({
        cliente_nome: nome,
        cliente_celular: celular,
        cliente_email: email,
        veiculo: {
          placa, tipo, uf, marca, modelo,
          ano_modelo: ano ? Number(ano) : null,
          valor_fipe_centavos: paraCentavos(valor) ?? 0,
          codigo_fipe: modo === "fipe" ? codigoFipe : null,
          fonte: modo === "fipe" && codigoFipe ? "fipe" : "manual",
        },
      });
      if (r.ok) router.push(`/negociacoes/${r.id}`);
      else { setErro(r.erro); setCampos(r.campos ?? {}); }
    });
  }

  const modelosFiltrados = filtroModelo
    ? modelos.filter((m) => m.name.toLowerCase().includes(filtroModelo.toLowerCase()))
    : modelos;

  return (
    <form onSubmit={enviar} className="grid gap-6 lg:grid-cols-5">
      <Cartao className="p-5 sm:p-6 lg:col-span-2">
        <h2 className="mb-4 text-base font-bold">1. Cliente</h2>
        <div className="space-y-4">
          <Campo rotulo="Nome completo" erro={campos.cliente_nome}>
            <Entrada value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Maria da Silva" autoFocus />
          </Campo>
          <Campo rotulo="Celular (WhatsApp)" erro={campos.cliente_celular}>
            <Entrada value={celular} onChange={(e) => setCelular(mascaraCelular(e.target.value))} inputMode="tel" placeholder="(11) 98765-4321" />
          </Campo>
          <Campo rotulo="E-mail" erro={campos.cliente_email} ajuda="Opcional">
            <Entrada value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="maria@email.com" />
          </Campo>
        </div>
      </Cartao>

      <Cartao className="p-5 sm:p-6 lg:col-span-3">
        <h2 className="mb-4 text-base font-bold">2. Veículo</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo rotulo="Placa" erro={campos.placa}>
            <Entrada value={placa} onChange={(e) => setPlaca(mascaraPlaca(e.target.value))} placeholder="ABC1D23" className="uppercase" />
          </Campo>
          <Campo rotulo="Tipo" erro={campos.tipo}>
            <Selecao value={tipo} onChange={(e) => trocarTipo(e.target.value as TipoVeiculo)}>
              <option value="carro">Carro</option>
              <option value="moto">Moto</option>
              <option value="caminhao">Caminhão</option>
            </Selecao>
          </Campo>
          <Campo rotulo="Estado onde circula" erro={campos.uf}>
            <Selecao value={uf} onChange={(e) => setUf(e.target.value)}>
              <option value="">Escolha…</option>
              {UFS.map((u) => <option key={u} value={u}>{u} · {NOME_UF[u]}</option>)}
            </Selecao>
          </Campo>
        </div>

        <div className="mt-5 inline-flex rounded-lg bg-slate-100 p-1 text-sm">
          {(["fipe", "manual"] as Modo[]).map((m) => (
            <button key={m} type="button" onClick={() => { if (m === "fipe" && modo !== "fipe") setCarregando("marcas"); setModo(m); }}
              className={`rounded-md px-3 py-1.5 font-semibold ${modo === m ? "bg-white text-marca-700 shadow-sm" : "text-slate-600"}`}>
              {m === "fipe" ? "Buscar na FIPE" : "Digitar à mão"}
            </button>
          ))}
        </div>

        {modo === "fipe" && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Marca">
              <Selecao value={selMarca} onChange={(e) => escolherMarca(e.target.value)} disabled={!marcas.length}>
                <option value="">{carregando === "marcas" ? "Carregando…" : "Escolha a marca"}</option>
                {marcas.map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
              </Selecao>
            </Campo>
            <Campo rotulo="Modelo">
              <Entrada value={filtroModelo} onChange={(e) => setFiltroModelo(e.target.value)} placeholder="Filtrar modelo…" disabled={!modelos.length} className="mb-2" />
              <Selecao value={selModelo} onChange={(e) => escolherModelo(e.target.value)} disabled={!modelos.length}>
                <option value="">{carregando === "modelos" ? "Carregando…" : `Escolha o modelo${modelos.length ? ` (${modelosFiltrados.length})` : ""}`}</option>
                {modelosFiltrados.map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
              </Selecao>
            </Campo>
            <Campo rotulo="Ano modelo">
              <Selecao value={selAno} onChange={(e) => escolherAno(e.target.value)} disabled={!anos.length}>
                <option value="">{carregando === "anos" ? "Carregando…" : "Escolha o ano"}</option>
                {anos.map((a) => <option key={a.code} value={a.code}>{a.name.replace("32000", "Zero km")}</option>)}
              </Selecao>
            </Campo>
            <Campo rotulo="Valor FIPE" erro={campos.valor_fipe} ajuda={codigoFipe ? `Código FIPE ${codigoFipe}` : undefined}>
              <Entrada value={carregando === "preço" ? "Consultando…" : valor ? `R$ ${valor}` : ""} readOnly placeholder="—" />
            </Campo>
            {erroFipe && (
              <div className="sm:col-span-2">
                <Aviso tipo="alerta">
                  {erroFipe}{" "}
                  <button type="button" className="font-semibold underline" onClick={() => setModo("manual")}>Digitar à mão</button>
                </Aviso>
              </div>
            )}
          </div>
        )}

        {modo === "manual" && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Marca" erro={campos.marca} ajuda="Como a FIPE escreve, ex.: VW - VolksWagen">
              <Entrada value={marca} onChange={(e) => setMarca(e.target.value)} placeholder="Hyundai" />
            </Campo>
            <Campo rotulo="Modelo" erro={campos.modelo} ajuda="Nome completo da versão na FIPE">
              <Entrada value={modelo} onChange={(e) => setModelo(e.target.value)} placeholder="Creta Attitude 1.6 16V Flex Aut." />
            </Campo>
            <Campo rotulo="Ano modelo" erro={campos.ano_modelo}>
              <Entrada value={ano} onChange={(e) => setAno(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" placeholder="2018" />
            </Campo>
            <Campo rotulo="Valor FIPE" erro={campos.valor_fipe}>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
                <Entrada value={valor} onChange={(e) => setValor(mascaraDinheiro(e.target.value))} inputMode="numeric" placeholder="77.829,00" className="pl-10" />
              </div>
            </Campo>
          </div>
        )}
        {modo === "fipe" && (campos.marca || campos.modelo) && <p className="mt-2 text-xs text-red-600">Escolha marca, modelo e ano na FIPE.</p>}
      </Cartao>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end lg:col-span-5">
        {erro && <div className="sm:mr-auto"><Aviso tipo="erro">{erro}</Aviso></div>}
        <Botao type="button" variante="secundario" onClick={() => router.back()}>Cancelar</Botao>
        <Botao type="submit" disabled={salvando}>{salvando ? "Salvando…" : "Salvar e cotar"}</Botao>
      </div>
    </form>
  );
}
