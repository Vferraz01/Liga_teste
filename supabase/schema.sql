-- Schema do Rumo Cotações. Rode uma vez no SQL Editor do Supabase.
-- Os dados (tabelas de preço, listas de veículos e usuários de teste) são
-- carregados automaticamente pelo app no primeiro acesso, a partir de docs/dados.json.
--
-- Segurança: RLS ligado em todas as tabelas e NENHUMA policy. Ou seja, a chave
-- pública (publishable/anon) não lê nem grava nada. Todo acesso a dados passa
-- pelo servidor do Next.js, que confere o login e o perfil antes de usar a
-- chave secreta (que nunca vai pro navegador).

create extension if not exists pgcrypto;

-- ---------- Configuração ----------
create table if not exists regionais (
  id text primary key,
  nome text not null,
  ufs text[] not null default '{}'
);

create table if not exists bases (
  id text primary key,
  nome text not null,
  publico text not null default 'interno',
  regionais text[] not null default '{}'
);

create table if not exists categorias (
  id text primary key,
  nome text not null,
  tipo_veiculo text not null,
  desempate int not null
);

create table if not exists servicos (
  id text primary key,
  nome text not null,
  tipo text,
  descricao text
);

create table if not exists adicionais (
  id text primary key,
  nome text not null,
  preco_centavos int not null check (preco_centavos >= 0),
  conflita_com text[] not null default '{}'
);

create table if not exists planos (
  id text primary key,
  nome text not null,
  descricao text not null default '',
  tipo_veiculo text not null,
  ordem int not null default 0,
  regionais text[] not null default '{}',
  composicao jsonb not null default '{}'::jsonb
);

create table if not exists tabelas (
  id text primary key,
  regional text not null references regionais(id),
  nome text not null,
  vigente_de date not null,
  vigente_ate date,
  adesao_padrao_centavos int not null check (adesao_padrao_centavos >= 0),
  lista_de_veiculos text not null,
  teto_centavos jsonb not null default '{}'::jsonb,
  faixas jsonb not null default '[]'::jsonb
);

create table if not exists listas_veiculos (
  id text primary key,
  dados jsonb not null
);

-- ---------- Usuários ----------
create table if not exists perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  email text not null,
  papel text not null check (papel in ('admin', 'vendedor')),
  base_id text references bases(id),
  whatsapp text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ---------- Comercial ----------
create table if not exists negociacoes (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  vendedor_id uuid not null references perfis(id),
  base_id text not null references bases(id),
  etapa text not null default 'novo_lead'
    check (etapa in ('novo_lead', 'cotacao', 'em_negociacao', 'venda', 'perdida')),
  cliente_nome text not null,
  cliente_celular text not null,
  cliente_email text,
  veiculo jsonb not null,
  observacao text
);

create sequence if not exists cotacao_numero_seq start 1;

create table if not exists cotacoes (
  id uuid primary key default gen_random_uuid(),
  numero int not null unique default nextval('cotacao_numero_seq'),
  criado_em timestamptz not null default now(),
  negociacao_id uuid not null references negociacoes(id) on delete cascade,
  vendedor_id uuid not null references perfis(id),
  status text not null check (status in ('ok', 'fora_da_tabela')),
  valida_ate date,
  token text not null unique default encode(gen_random_bytes(16), 'hex'),
  retrato jsonb not null
);

create index if not exists negociacoes_vendedor_idx on negociacoes(vendedor_id);
create index if not exists cotacoes_negociacao_idx on cotacoes(negociacao_id);

-- R26: a cotação gerada é um retrato que nunca muda.
create or replace function bloquear_alteracao_cotacao() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Cotação gerada não pode ser alterada: gere uma nova.';
end $$;

drop trigger if exists cotacoes_imutaveis on cotacoes;
create trigger cotacoes_imutaveis before update on cotacoes
  for each row execute function bloquear_alteracao_cotacao();

-- ---------- RLS: liga em tudo, sem policies ----------
alter table regionais enable row level security;
alter table bases enable row level security;
alter table categorias enable row level security;
alter table servicos enable row level security;
alter table adicionais enable row level security;
alter table planos enable row level security;
alter table tabelas enable row level security;
alter table listas_veiculos enable row level security;
alter table perfis enable row level security;
alter table negociacoes enable row level security;
alter table cotacoes enable row level security;

-- ---------- Permissões da API ----------
-- Só a chave secreta (papel service_role, usada no servidor) acessa as tabelas.
-- A chave pública (anon/authenticated) não recebe permissão nenhuma.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
