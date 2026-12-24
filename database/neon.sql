CREATE TABLE IF NOT EXISTS studio_usuarios(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),nome text, email text UNIQUE NOT NULL, telefone text, senha text NOT NULL, admin boolean DEFAULT false);
CREATE TABLE IF NOT EXISTS studio_sessoes(token text PRIMARY KEY, usuario uuid REFERENCES studio_usuarios, fim timestamptz);
CREATE TABLE IF NOT EXISTS studio_itens(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tipo text NOT NULL, cliente uuid REFERENCES studio_usuarios, origem uuid, dados jsonb NOT NULL, criado timestamptz DEFAULT now(), versao int DEFAULT 1);
CREATE UNIQUE INDEX IF NOT EXISTS studio_unico ON studio_itens(tipo) WHERE tipo='marca';
CREATE UNIQUE INDEX IF NOT EXISTS studio_projeto ON studio_itens(origem) WHERE tipo='projeto';
CREATE TABLE IF NOT EXISTS studio_operacoes (
 usuario uuid REFERENCES studio_usuarios NOT NULL,
 chave uuid NOT NULL, resumo text NOT NULL, resposta jsonb,
 criado timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(usuario,chave)
);
CREATE TABLE IF NOT EXISTS studio_auditoria (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 usuario uuid REFERENCES studio_usuarios NOT NULL, acao text NOT NULL,
 registro uuid, criado timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS studio_itens_cliente ON studio_itens(cliente,tipo);
CREATE INDEX IF NOT EXISTS studio_sessoes_fim ON studio_sessoes(fim);
