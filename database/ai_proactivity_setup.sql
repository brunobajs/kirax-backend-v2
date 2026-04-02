-- Tabela para Armazenamento de Insights Proativos Gerados por IA
CREATE TABLE IF NOT EXISTS notificacoes_ia (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID REFERENCES empresas(id) ON DELETE CASCADE,
    titulo VARCHAR(255) NOT NULL,
    mensagem TEXT NOT NULL,
    tipo VARCHAR(50) DEFAULT 'insight', -- insight, alerta, sugestao
    prioridade VARCHAR(20) DEFAULT 'media', -- baixa, media, alta
    lida BOOLEAN DEFAULT false,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_notificacoes_ia_empresa ON notificacoes_ia(empresa_id);
CREATE INDEX IF NOT EXISTS idx_notificacoes_ia_lida ON notificacoes_ia(lida);
