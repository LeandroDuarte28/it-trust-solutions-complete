-- ====================================================================
-- MIGRAÇÃO: Cria tabela de interesse no Sistema de Gestão (ERP)
-- Projeto: IT Trust Solutions
-- Execute uma vez no SQL Editor do Supabase (projeto kcyxgolqpxyxalxoxvwp)
-- ====================================================================

CREATE TABLE IF NOT EXISTS public.interesse_sistema_gestao (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  empresa text NOT NULL CHECK (char_length(btrim(empresa)) >= 2),
  cnpj text NOT NULL CHECK (cnpj ~ '^\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2}$'),
  contato text NOT NULL CHECK (char_length(btrim(contato)) >= 3),
  email_contato text NOT NULL CHECK (email_contato ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  celular text NOT NULL CHECK (celular ~ '^\(\d{2}\) \d{4,5}-\d{4}$'),
  ramo_atividade text NOT NULL CHECK (char_length(btrim(ramo_atividade)) >= 2),
  utiliza_sistema boolean NOT NULL,
  sistema_atual text,
  modulos_interesse text[] NOT NULL CHECK (cardinality(modulos_interesse) >= 1),
  qtd_funcionarios integer NOT NULL CHECK (qtd_funcionarios >= 1 AND qtd_funcionarios <= 100000),
  aceita_comunicacoes boolean NOT NULL DEFAULT false,
  protocolo text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'Pendente' CHECK (status IN ('Pendente', 'Contatado', 'Concluido'))
);

COMMENT ON TABLE public.interesse_sistema_gestao IS
  'Registros de gestores interessados no Sistema de Gestão da IT Trust Solutions.';

-- Índices para listagem ordenada por data e filtragem por status no relatório diário
CREATE INDEX IF NOT EXISTS idx_interesse_gestao_created_at
  ON public.interesse_sistema_gestao (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_interesse_gestao_status_created
  ON public.interesse_sistema_gestao (status, created_at DESC);

-- Segurança via Row-Level Security (RLS)
ALTER TABLE public.interesse_sistema_gestao ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS anon_insert_interesse_gestao ON public.interesse_sistema_gestao;
CREATE POLICY anon_insert_interesse_gestao
  ON public.interesse_sistema_gestao
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    char_length(btrim(empresa)) >= 2
    AND char_length(btrim(contato)) >= 3
    AND cardinality(modulos_interesse) >= 1
    AND qtd_funcionarios >= 1
  );

-- Leitura habilitada para a rotina de relatório diário via PostgREST (mesmo padrão da tabela orcamentos)
DROP POLICY IF EXISTS anon_select_interesse_gestao ON public.interesse_sistema_gestao;
CREATE POLICY anon_select_interesse_gestao
  ON public.interesse_sistema_gestao
  FOR SELECT
  TO anon, authenticated, service_role
  USING (true);
