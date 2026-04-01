-- Evolução para SaaS: Configuração de Módulos Dinâmicos
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS modulos_config JSONB DEFAULT '{"vendas": true, "relacionamento": true, "varejo": true, "calendario": true}'::jsonb;

-- Comentário: Essa coluna permitirá que o Master Admin habilite/desabilite módulos específicos por cliente.
