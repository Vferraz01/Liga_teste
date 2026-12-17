# Rumo Cotações: motor de cotações de proteção veicular

Sistema que **emite uma negociação de proteção veicular**: o vendedor cadastra o cliente e o veículo, cota os planos com as tabelas de preço reais, gera a cotação (um retrato que não muda mais) e envia ao cliente uma **proposta pública** com a marca **Rumo Proteção Veicular**. A negociação anda por um **funil** até a venda ou a perda.

Teste prático para Desenvolvedor(a) Full Stack Júnior (LIGA / Pancore).

- **App publicado:** https://liga-teste-gilt.vercel.app
- **Manual de como cotar (com telas):** [docs/manual-como-cotar.md](docs/manual-como-cotar.md)

## Acessos de teste

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | `admin@rumo.app` | `Rumo@2026` |
| Vendedor | `vendedor@rumo.app` | `Rumo@2026` |

O **vendedor** cota e acompanha as negociações dele. O **administrador** vê todas as negociações e também mexe na **Configuração**.

## Stack

- **Next.js 16 (App Router, Server Components, Server Actions) + TypeScript + Tailwind CSS 4**
- **Supabase**: Postgres + Auth (e-mail e senha)
- **Vitest** para os testes do motor de cálculo
- Deploy na **Vercel**

## Como rodar localmente

1. Crie um projeto no Supabase e rode `supabase/schema.sql` no SQL Editor.
2. Copie `.env.example` para `.env.local` e preencha:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   SUPABASE_SECRET_KEY=sb_secret_...
   ```
3. Instale e rode:
   ```bash
   npm install
   npm run dev
   ```
4. Abra `http://localhost:3000`. **No primeiro acesso, o app carrega o `docs/dados.json` no banco** (regionais, bases, categorias, serviços, adicionais, planos, 6 tabelas com 298 faixas e as listas de veículos) e **cria os dois usuários de teste**. Não há nada a configurar à mão.

Testes do motor:

```bash
npm test
```

## Onde está cada coisa

| Caminho | O quê |
|---|---|
| `src/lib/cotacao/motor.ts` | **Motor de cálculo**: funções puras, sem banco, regras R1 a R25 do playbook (cada trecho cita a regra) |
| `src/lib/cotacao/tipos.ts` | Tipos do `dados.json`, da entrada e das três respostas (erro, fora da tabela, ok) |
| `src/lib/cotacao/__tests__/` | Os **10 casos de conferência** comparados campo a campo, mais **39 testes regra a regra** |
| `src/lib/negociacoes.ts` | Server Actions do fluxo: criar negociação, simular, gerar cotação, mover etapa |
| `src/lib/configuracao.ts` | Server Actions da Configuração (todas exigem administrador) |
| `src/lib/seed.ts` | Carga automática do `dados.json` e dos usuários de teste |
| `src/app/(app)/` | Telas logadas: início, funil, nova negociação, negociação/cotador, histórico, configuração |
| `src/app/p/[token]/` | **Proposta pública** (sem login) |
| `supabase/schema.sql` | Tabelas, trigger de imutabilidade e permissões |

## Decisões

**Cálculo**
- O motor é uma **função pura** `cotar(dados, entrada)`. O mesmo código roda nos testes (com o `dados.json`) e no app (com as tabelas lidas do banco). Por isso o que os testes provam vale para o que o vendedor vê.
- Dinheiro é sempre **inteiro em centavos**. As duas divisões (participação percentual e cupom) arredondam **meio centavo para cima** com aritmética inteira, sem ponto flutuante.
- A tela de cotação **recalcula no servidor a cada ajuste** (plano, adicionais, cupom, adesão). O navegador nunca calcula preço.
- Os testes vão além dos 10 casos, porque o avaliador roda casos que não vimos. Há testes para: todos os códigos de erro, as bordas das faixas e do teto, vigência nas duas pontas, desempate por tabela mais recente, versão contra família, família mais longa, ano mínimo, caminhão, adicionais conflitantes, adesão da faixa contra a padrão, adesão combinada e validade virando o mês.

**Gravação (R26)**
- "Gerar cotação" grava em `cotacoes.retrato` (jsonb) **tudo** o que a proposta mostra: cliente, veículo, vendedor, regional, tabela, categoria, faixa, entrada e o resultado completo por plano. A proposta **nunca recalcula**: lê o retrato.
- Um **trigger no Postgres bloqueia qualquer `UPDATE`** em `cotacoes`. Mudou a tabela? Gera-se uma nova cotação.
- O número é sequencial (sequence do Postgres). Veículo fora da tabela também é gravado, sem planos, com o motivo.

**Segurança**
- Login de verdade (Supabase Auth). O `proxy.ts` manda para o login quem não está autenticado, e **cada página e cada Server Action confere o usuário e o perfil no servidor**.
- **RLS ligado em todas as tabelas, sem policies, e sem permissão para os papéis `anon` e `authenticated`.** A chave pública (que vai no navegador) não lê nem grava nada. Só o servidor acessa os dados, com a chave secreta (módulo `server-only`, variável de ambiente, nunca no código).
- A proposta pública é acessada por um **token aleatório de 128 bits**, não pelo número sequencial, para que ninguém consiga listar propostas alheias trocando o número.
- O vendedor só vê e mexe nas negociações dele. Só o administrador entra na Configuração.

**Produto (fluxo de quem vende)**
- A nova negociação já leva o vendedor direto para o cotador.
- No cotador, os planos aparecem lado a lado, com a mensalidade final em destaque e a composição (tabela + adicionais − cupom) logo abaixo.
- A cotação gerada oferece **Abrir proposta**, **Copiar link** e **Enviar no WhatsApp**. Esse último abre o WhatsApp com uma mensagem pronta para o celular do cliente.
- Gerar a primeira cotação move a negociação de "Novo lead" para "Cotação" automaticamente. As outras etapas o vendedor move no funil ou na negociação.
- A proposta tem cara de documento: marca, número, validade, cliente, veículo, planos com todos os serviços, adesão, participação, rastreador e o contato do vendedor (com botão de WhatsApp). Ela imprime e salva em PDF.
- **FIPE:** a busca usa a API pública (marca → modelo → ano → valor). Se a API recusar (limite de uso), o vendedor pode **digitar à mão**.

**Suposições registradas**
- **Data da cotação:** por padrão é hoje (horário de Brasília). O campo pode ser alterado para conferir tabelas antigas, como no caso P08.
- **Estado de circulação obrigatório no cadastro:** o playbook lista o estado entre os dados do veículo e ele define a regional e o preço, então a tela sempre pede. A regra R2 (cotar sem estado quando a base atende uma regional só) está implementada e testada no motor.
- **Base:** o vendedor cota pela base do seu usuário. O administrador pode escolher a base no cotador.
- **Gerar sem plano escolhido** é permitido: a proposta mostra todos os planos, e a adesão é a de tabela (R23).
- **Sobreposição de faixas:** na edição das tabelas, faixas da mesma categoria não podem se sobrepor, e o teto é recalculado pelo maior "até" (R11).
- **Conflitos entre adicionais** são simétricos: se A conflita com B, B conflita com A.
- **Valor entre faixas:** se o valor FIPE cair num buraco entre faixas (abaixo do teto), a resposta é fora da tabela com o motivo `sem_faixa`.

## Como a IA foi usada

O projeto foi construído com o **Claude Code** (os commits têm o Claude como autor e coautor). O fluxo foi este:
1. Leitura do playbook, do manual e do `dados.json`, com um resumo das regras, das telas e dos critérios, e um plano aprovado antes de escrever código.
2. **Motor e testes primeiro**, como o manual sugere. Os 10 casos passaram e, em seguida, vieram os testes por regra.
3. Telas, banco e segurança. Depois, revisão do fluxo do vendedor e da proposta no celular.

## O que ficou de fora

- Edição da lista de veículos: fica só importada, como o enunciado permite.
- Histórico de quem alterou cada tabela (auditoria) e paginação no histórico de cotações (limitado às 200 mais recentes).
