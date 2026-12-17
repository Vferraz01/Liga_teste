# Manual: como cotar na Rumo Proteção Veicular

Guia rápido para o vendedor emitir uma negociação do começo ao fim. Leva uns 2 minutos.

**Endereço:** https://liga-teste-gilt.vercel.app

| Perfil | E-mail | Senha |
|---|---|---|
| Vendedor | `vendedor@rumo.app` | `Rumo@2026` |
| Administrador | `admin@rumo.app` | `Rumo@2026` |

---

## 1. Entrar

Abra o endereço e entre com o seu e-mail e a sua senha. Sem login só se abre a proposta pública (o link que o cliente recebe).

![Tela de login](manual/01-login.png)

A tela **Início** traz os números do funil e as últimas negociações. Para começar, clique em **Nova negociação**.

![Início](manual/02-inicio.png)

## 2. Cadastrar cliente e veículo

1. **Cliente:** nome completo e celular com WhatsApp são obrigatórios. O e-mail é opcional.
2. **Veículo:** placa (padrão antigo ou Mercosul), tipo (carro, moto ou caminhão) e o **estado onde o veículo circula**. O estado define a regional e, com ela, a tabela de preços.
3. **Buscar na FIPE:** escolha a marca e depois o modelo (dá para filtrar digitando parte do nome) e o ano. O valor FIPE e o código são preenchidos sozinhos.

![Cadastro com busca na FIPE](manual/03-nova-fipe.png)

Se a FIPE estiver fora do ar ou recusar a consulta, clique em **Digitar à mão** e preencha marca, modelo, ano e valor como aparecem na FIPE.

![Cadastro digitando à mão](manual/04-nova-manual.png)

Clique em **Salvar e cotar**. A negociação entra no funil como **Novo lead** e abre o cotador.

## 3. Cotar

O cotador recalcula na hora, a cada mudança que você faz.

- **Faixa do veículo:** o topo mostra a regional, a categoria (carro, utilitário, importado, moto…), a faixa FIPE, a participação (cota) e se é exigido rastreador.
- **Planos:** aparecem apenas os planos que a tabela oferece para essa faixa e regional, cada um com a mensalidade e a lista de serviços.
- **Cupom de desconto:** 5%, 10% ou 15%. Vale só para a mensalidade, com os adicionais incluídos, e não se aplica à adesão.
- **Data da cotação:** já vem com a data de hoje e é ela que define qual tabela está vigente.

![Cotador](manual/05-cotador.png)

Em cada plano você pode:

- **marcar adicionais** (carro reserva, vidros…). Adicionais que conflitam entre si não podem ser marcados juntos;
- **mudar a adesão**: deixe o campo vazio para usar a adesão da tabela, ou digite outro valor combinado com o cliente (zero inclusive);
- clicar em **Escolher este plano** para marcar o plano que o cliente escolheu. Esse passo é opcional: a proposta pode sair com todos os planos para o cliente comparar.

![Cotador com plano escolhido](manual/06-cotador-completo.png)

## 4. Gerar a cotação e enviar a proposta

Clique em **Gerar cotação**. O sistema grava uma cotação numerada (nº 000001, 000002…) e válida por 7 dias. Os valores ficam congelados no momento da geração: se a tabela mudar depois, aquela cotação não muda. Na primeira cotação a negociação passa sozinha de **Novo lead** para **Cotação**.

![Cotação gerada](manual/07-cotacao-gerada.png)

- **Abrir proposta:** abre o documento que o cliente vai ver.
- **Copiar link:** copia o endereço da proposta.
- **Enviar no WhatsApp** (na lista *Cotações geradas*): abre o WhatsApp com a mensagem e o link da proposta já prontos para o celular do cliente.

A proposta abre **sem login**, no celular ou no computador, com os botões **Falar no WhatsApp** (fala com o vendedor) e **Salvar em PDF**.

| Celular | Computador |
|---|---|
| ![Proposta no celular](manual/08-proposta-celular.png) | ![Proposta no computador](manual/09-proposta-computador.png) |

## 5. Quando o veículo está fora da tabela

Quando o veículo não tem preço (acima do teto da categoria, ano anterior ao mínimo, modelo não coberto, faixa sem plano…), o cotador explica o motivo e mostra a regional e a tabela consultadas. Não existe "cotar pelo teto". Use **Gravar cotação sem planos** para que a tentativa fique registrada na negociação.

![Fora da tabela](manual/10-fora-da-tabela.png)

## 6. Acompanhar o funil

Em **Funil** as negociações ficam separadas por etapa: *Novo lead → Cotação → Em negociação → Venda / Perdida*. Para mudar a etapa, abra a negociação e clique na etapa desejada no topo.

![Funil](manual/11-funil.png)

Em **Histórico e propostas** ficam todas as cotações geradas, cada uma com o link da proposta.

![Histórico](manual/12-historico.png)

## 7. Administrador: manter as tabelas

O perfil administrador tem o menu **Configuração**, onde cadastra regionais, bases, serviços, adicionais, planos, tabelas de preço e usuários. Um vendedor que tente abrir essas telas volta para o Início.

![Tabelas de preço](manual/13-admin-tabelas.png)

No editor de cada tabela o administrador define a vigência e as faixas FIPE, com a mensalidade de cada plano, a participação e a adesão. O sistema não deixa salvar faixas sobrepostas. Para lançar uma tabela nova sem perder o histórico, use **Duplicar**, ajuste a cópia e defina a nova vigência. As cotações antigas continuam com os valores da época.

![Editor de tabela](manual/14-admin-tabela-editor.png)

![Planos](manual/15-admin-planos.png)
