-- Módulo de Logística e Cargas
CREATE TABLE IF NOT EXISTS produtos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID REFERENCES empresas(id),
    nome VARCHAR(100) NOT NULL,
    peso_kg DECIMAL(10,2),
    sku VARCHAR(50),
    estoque_atual INTEGER DEFAULT 0,
    estoque_minimo INTEGER DEFAULT 10,
    preco_venda DECIMAL(10,2),
    unidades_por_palete INTEGER,
    paletes_por_caminhao INTEGER DEFAULT 14,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cargas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID REFERENCES empresas(id),
    cidade VARCHAR(100) NOT NULL,
    status VARCHAR(20) DEFAULT 'aberta' CHECK (status IN ('aberta', 'fechada', 'em_transito')),
    paletes_atuais DECIMAL(10,2) DEFAULT 0,
    paletes_maximos INTEGER DEFAULT 14,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de Conhecimento da Empresa para Atendimento IA
CREATE TABLE IF NOT EXISTS conhecimento_ia (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    prompt_conhecimento TEXT NOT NULL,
    menu_opcoes JSONB,
    tempo_resposta_medio VARCHAR(50),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de Notificações Ativas (IA Neural)
CREATE TABLE IF NOT EXISTS notificacoes_ia (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    usuario_id UUID REFERENCES usuarios(id),
    tipo VARCHAR(50), -- 'churn_risk', 'stock_critical', 'logistics_full'
    titulo VARCHAR(255),
    mensagem TEXT,
    lida BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notificacoes_ia_empresa_id ON notificacoes_ia(empresa_id);

CREATE INDEX IF NOT EXISTS idx_conhecimento_empresa_id ON conhecimento_ia(empresa_id);

-- Trigger para atualizar cargas baseado em novos pedidos (Simulação rápida)
-- Em um sistema real, isso seria disparado na inserção de um pedido.
