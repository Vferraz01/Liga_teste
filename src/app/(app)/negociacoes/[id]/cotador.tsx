"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Aviso, Botao, Campo, Cartao, cx, Entrada, Selecao, Selo } from "@/components/ui";
import type { PlanoCotado, ResultadoCotacao } from "@/lib/cotacao/tipos";
import { dataBr, mascaraDinheiro, paraCentavos, reais } from "@/lib/formato";
import { gerarCotacao, simularCotacao, type Ajustes } from "@/lib/negociacoes";

interface Props {
  negociacaoId: string;
  hoje: string;
  admin: boolean;
  bases: { id: string; nome: string }[];
  baseNegociacao: string;
  nomes: { regionais: Record<string, string>; tabelas: Record<string, string>; categorias: Record<string, string> };
}

const MOTIVOS: Record<string, string> = {
  nao_coberto: "Sem plano disponível para esse veículo",
  ano_nao_coberto: "Ano do veículo não coberto",
  sem_faixa: "A categoria do veículo não tem faixa de preço na tabela",
  acima_do_teto: "Valor FIPE acima do teto",
};

export function Cotador({ negociacaoId, hoje, admin, bases, baseNegociacao, nomes }: Props) {
  const [plano, setPlano] = useState<string | null>(null);
  const [adicionais, setAdicionais] = useState<Record<string, string[]>>({});
  const [adesoesTxt, setAdesoesTxt] = useState<Record<string, string>>({});
  const [cupom, setCupom] = useState<number>(0);
  const [data, setData] = useState(hoje);
  const [base, setBase] = useState(baseNegociacao);

  const [resultado, setResultado] = useState<ResultadoCotacao | null>(null);
  const [calculando, setCalculando] = useState(false);
  const [gerando, iniciar] = useTransition();
  const [erroGerar, setErroGerar] = useState<string | null>(null);
  const [gerada, setGerada] = useState<{ numero: number; token: string } | null>(null);
  const seq = useRef(0);

  const adesoes: Record<string, number> = {};
  for (const [p, txt] of Object.entries(adesoesTxt)) {
    const c = paraCentavos(txt);
    if (txt.trim() !== "" && c != null) adesoes[p] = c;
  }
  const ajustes: Ajustes = { plano, adicionais, adesoes, cupom_pct: cupom || null, data, base };
  const chave = JSON.stringify(ajustes);

  useEffect(() => {
    const meu = ++seq.current;
    const t = setTimeout(async () => {
      setCalculando(true);
      try {
        const r = await simularCotacao(negociacaoId, JSON.parse(chave));
        if (meu !== seq.current || r.status === "sem_acesso") return;
        // Se o plano escolhido sumiu (ex.: mudou a data e a categoria), desmarca e recalcula.
        if (r.status === "erro" && r.erro === "plano_indisponivel") setPlano(null);
        else setResultado(r);
      } finally {
        if (meu === seq.current) setCalculando(false);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [chave, negociacaoId]);

  function alternarAdicional(p: string, id: string) {
    setGerada(null);
    setAdicionais((a) => {
      const atual = new Set(a[p] ?? []);
      if (atual.has(id)) atual.delete(id); else atual.add(id);
      return { ...a, [p]: [...atual] };
    });
  }

  function gerar() {
    setErroGerar(null);
    iniciar(async () => {
      const r = await gerarCotacao(negociacaoId, ajustes);
      if (r.ok) setGerada({ numero: r.numero, token: r.token });
      else setErroGerar(r.erro);
    });
  }

  const mudou = () => setGerada(null);

  return (
    <div className="space-y-4">
      <Cartao className="p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Campo rotulo="Cupom de desconto" ajuda="Só na mensalidade">
            <Selecao value={cupom} onChange={(e) => { setCupom(Number(e.target.value)); mudou(); }}>
              <option value={0}>Sem cupom</option>
              <option value={5}>5%</option>
              <option value={10}>10%</option>
              <option value={15}>15%</option>
            </Selecao>
          </Campo>
          <Campo rotulo="Data da cotação" ajuda="Define a tabela vigente">
            <Entrada type="date" value={data} onChange={(e) => { setData(e.target.value || hoje); mudou(); }} />
          </Campo>
          {admin && (
            <Campo rotulo="Base" ajuda="Só o administrador troca">
              <Selecao value={base} onChange={(e) => { setBase(e.target.value); mudou(); }}>
                {bases.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
              </Selecao>
            </Campo>
          )}
          <div className="flex items-end text-xs text-slate-500">
            {calculando ? "Calculando…" : resultado?.status === "ok" ? `Tabela: ${nomes.tabelas[resultado.tabela] ?? resultado.tabela}` : ""}
          </div>
        </div>
      </Cartao>

      {!resultado && <Cartao className="p-8 text-center text-sm text-slate-500">Calculando os planos…</Cartao>}

      {resultado?.status === "erro" && <Aviso tipo="erro"><strong>Não dá para cotar:</strong> {resultado.mensagem}</Aviso>}

      {resultado?.status === "fora_da_tabela" && (
        <Cartao className="p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Selo cor="ambar">Fora da tabela</Selo>
              <p className="mt-2 font-semibold">{MOTIVOS[resultado.motivo]}</p>
              <p className="text-sm text-slate-600">
                {resultado.motivo === "acima_do_teto" && `O teto da categoria ${nomes.categorias[resultado.categoria ?? ""] ?? ""} é ${reais(resultado.teto_centavos)}. Não existe cotar pelo teto.`}
                {resultado.motivo === "ano_nao_coberto" && `Essa marca é coberta a partir do ano ${resultado.cobre_desde}.`}
                {resultado.motivo === "nao_coberto" && "O modelo não está na lista de veículos da tabela desta regional."}
                {resultado.motivo === "sem_faixa" && `Categoria ${nomes.categorias[resultado.categoria ?? ""] ?? resultado.categoria} sem preço nesta tabela.`}
              </p>
              <p className="mt-1 text-xs text-slate-500">Regional {nomes.regionais[resultado.regional]} · {nomes.tabelas[resultado.tabela]}</p>
            </div>
            <Botao variante="secundario" onClick={gerar} disabled={gerando || calculando}>
              {gerando ? "Gravando…" : "Gravar cotação sem planos"}
            </Botao>
          </div>
        </Cartao>
      )}

      {resultado?.status === "ok" && (
        <>
          <Cartao className="grid grid-cols-2 gap-4 p-4 text-sm sm:grid-cols-5 sm:p-5">
            <Info rotulo="Regional" valor={nomes.regionais[resultado.regional]} />
            <Info rotulo="Categoria" valor={nomes.categorias[resultado.categoria]} />
            <Info rotulo="Faixa FIPE" valor={`${reais(resultado.faixa[0])} a ${reais(resultado.faixa[1])}`} />
            <Info rotulo="Participação" valor={reais(resultado.participacao.valor_centavos)}
              extra={resultado.participacao.tipo === "percentual" ? `${(resultado.participacao.bps ?? 0) / 100}% da FIPE` : "Valor fixo"} />
            <Info rotulo="Rastreador" valor={resultado.cobra_rastreador ? "Obrigatório" : "Não exige"} />
          </Cartao>

          <div className={cx("grid gap-4", resultado.planos.length > 1 ? "md:grid-cols-2" : "md:max-w-xl")}>
            {resultado.planos.map((p) => (
              <CartaoPlano key={p.plano} p={p} escolhido={plano === p.plano}
                escolher={() => { setPlano(plano === p.plano ? null : p.plano); mudou(); }}
                alternar={(id) => alternarAdicional(p.plano, id)}
                adesaoTxt={adesoesTxt[p.plano] ?? ""}
                setAdesao={(v) => { setAdesoesTxt((a) => ({ ...a, [p.plano]: v })); mudou(); }} />
            ))}
          </div>

          <Cartao className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="text-sm">
              <p className="font-semibold">
                {plano ? `Plano escolhido: ${resultado.planos.find((x) => x.plano === plano)?.nome}` : "Nenhum plano escolhido"}
              </p>
              <p className="text-slate-600">
                Adesão {reais(resultado.adesao_final_centavos)} · válida até {dataBr(resultado.valida_ate)}
                {!plano && " · a proposta mostra todos os planos; escolher um destaca o do cliente"}
              </p>
            </div>
            <Botao variante="destaque" onClick={gerar} disabled={gerando || calculando}>
              {gerando ? "Gerando…" : "Gerar cotação"}
            </Botao>
          </Cartao>
        </>
      )}

      {erroGerar && <Aviso tipo="erro">{erroGerar}</Aviso>}
      {gerada && <CotacaoGerada {...gerada} />}
    </div>
  );
}

function Info({ rotulo, valor, extra }: { rotulo: string; valor?: string; extra?: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{rotulo}</p>
      <p className="font-semibold">{valor ?? "—"}</p>
      {extra && <p className="text-xs text-slate-500">{extra}</p>}
    </div>
  );
}

function CartaoPlano({ p, escolhido, escolher, alternar, adesaoTxt, setAdesao }: {
  p: PlanoCotado; escolhido: boolean; escolher: () => void; alternar: (id: string) => void; adesaoTxt: string; setAdesao: (v: string) => void;
}) {
  const [verTodos, setVerTodos] = useState(false);
  const servicos = verTodos ? p.servicos : p.servicos.slice(0, 6);
  const temDesconto = p.mensalidade_final_centavos !== p.mensalidade_original_centavos + p.adicionais_centavos;
  return (
    <Cartao className={cx("flex flex-col p-5 transition", escolhido && "ring-2 ring-marca-600")}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold">{p.nome}</h3>
          <p className="text-sm text-slate-600">{p.descricao}</p>
        </div>
        {escolhido && <Selo cor="marca">Escolhido</Selo>}
      </div>

      <div className="mt-4">
        <p className="text-3xl font-extrabold tracking-tight">{reais(p.mensalidade_final_centavos)}<span className="text-sm font-medium text-slate-500">/mês</span></p>
        <p className="mt-1 text-xs text-slate-500">
          Tabela {reais(p.mensalidade_original_centavos)}
          {p.adicionais_centavos > 0 && ` + adicionais ${reais(p.adicionais_centavos)}`}
          {temDesconto && ` − cupom ${p.cupom_pct}%`}
        </p>
      </div>

      {p.adicionais_oferecidos.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Adicionais</p>
          <div className="space-y-1.5">
            {p.adicionais_oferecidos.map((a) => (
              <label key={a.id} className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50">
                <span className="flex items-center gap-2">
                  <input type="checkbox" checked={a.marcado} onChange={() => alternar(a.id)} className="h-4 w-4 accent-marca-700" />
                  {a.nome}
                </span>
                <span className="whitespace-nowrap text-slate-600">{a.preco_centavos ? `+ ${reais(a.preco_centavos)}` : "grátis"}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4">
        <Campo rotulo={`Adesão (tabela ${reais(p.adesao_original_centavos)})`} ajuda="Deixe vazio para usar a de tabela. Pode combinar outro valor, até zero.">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">R$</span>
            <Entrada value={adesaoTxt} onChange={(e) => setAdesao(e.target.value === "" ? "" : mascaraDinheiro(e.target.value))} inputMode="numeric" placeholder={mascaraDinheiro(String(p.adesao_original_centavos))} className="pl-10" />
          </div>
        </Campo>
      </div>

      <div className="mt-4 flex-1">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Serviços ({p.qtd_servicos})</p>
        <ul className="space-y-1 text-sm text-slate-700">
          {servicos.map((s) => <li key={s} className="flex gap-2"><span className="text-marca-600">✓</span>{s}</li>)}
        </ul>
        {p.servicos.length > 6 && (
          <button type="button" onClick={() => setVerTodos(!verTodos)} className="mt-2 text-sm font-semibold text-marca-700 hover:underline">
            {verTodos ? "Ver menos" : `+ ver mais ${p.servicos.length - 6} serviços`}
          </button>
        )}
      </div>

      <Botao variante={escolhido ? "secundario" : "primario"} className="mt-5 w-full" onClick={escolher}>
        {escolhido ? "Desmarcar plano" : "Escolher este plano"}
      </Botao>
    </Cartao>
  );
}

function CotacaoGerada({ numero, token }: { numero: number; token: string }) {
  const [copiado, setCopiado] = useState(false);
  const caminho = `/p/${token}`;
  return (
    <Aviso tipo="ok">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p><strong>Cotação nº {String(numero).padStart(6, "0")} gerada.</strong> Ela não muda mais, mesmo que a tabela mude.</p>
        <div className="flex flex-wrap gap-2">
          <Link href={caminho} target="_blank" className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800">Abrir proposta</Link>
          <button className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
            onClick={async () => { await navigator.clipboard.writeText(location.origin + caminho); setCopiado(true); }}>
            {copiado ? "Link copiado!" : "Copiar link"}
          </button>
        </div>
      </div>
    </Aviso>
  );
}
