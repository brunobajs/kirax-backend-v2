-- ========================================
-- Setup do Banco de Dados Kirax CRM
-- ========================================

-- Habilitar extensão UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ========================================
-- TABELA DE EMPRESAS
-- ========================================
CREATE TABLE empresas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(100) NOT NULL,
    telefone VARCHAR(20),
    email VARCHAR(100),
    plano VARCHAR(20) DEFAULT 'free' CHECK (plano IN ('free', 'starter', 'professional', 'enterprise')),
    billing_cycle VARCHAR(10) DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
    plan_expiry_date TIMESTAMP WITH TIME ZONE,
    whatsapp_configurado BOOLEAN DEFAULT FALSE,
    whatsapp_phone VARCHAR(20),
    whatsapp_phone_id VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ========================================
-- TABELA DE USUÁRIOS
-- ========================================
CREATE TABLE usuarios (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    senha VARCHAR(255) NOT NULL,
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('admin', 'user', 'manager')),
    plano VARCHAR(20) DEFAULT 'free' CHECK (plano IN ('free', 'starter', 'professional', 'enterprise')),
    ativo BOOLEAN DEFAULT TRUE,
    ultimo_login TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ========================================
-- TABELA DE LEADS
-- ========================================
CREATE TABLE leads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    created_by UUID REFERENCES usuarios(id),
    nome VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    telefone VARCHAR(20),
    empresa VARCHAR(100),
    cargo VARCHAR(100),
    origem VARCHAR(20) DEFAULT 'outro' CHECK (origem IN ('website', 'whatsapp', 'indicacao', 'email', 'social', 'outro')),
    status VARCHAR(20) DEFAULT 'novo' CHECK (status IN ('novo', 'contatado', 'reuniao_agendada', 'proposta_enviada', 'negociacao', 'ganho', 'perdido')),
    valor DECIMAL(10,2),
    observacoes TEXT,
    tags TEXT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ========================================
-- TABELA DE NEGÓCIOS (DEALS)
-- ========================================
CREATE TABLE deals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    created_by UUID REFERENCES usuarios(id),
    titulo VARCHAR(200) NOT NULL,
    descricao TEXT,
    valor DECIMAL(10,2) NOT NULL,
    estagio VARCHAR(20) DEFAULT 'lead' CHECK (estagio IN ('lead', 'qualificacao', 'proposta', 'negociacao', 'fechamento', 'ganho', 'perdido')),
    probabilidade INTEGER DEFAULT 0 CHECK (probabilidade >= 0 AND probabilidade <= 100),
    data_prevista_fechamento DATE,
    produtos JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ========================================
-- TABELA DE CONVERSAS COM IA
-- ========================================
CREATE TABLE conversas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    mensagem TEXT NOT NULL,
    resposta TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ========================================
-- TABELA DE LOGS DE USO DA IA
-- ========================================
CREATE TABLE ai_usage_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('chat', 'embedding', 'analysis')),
    input_length INTEGER,
    model VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ========================================
-- TABELA DE MENSAGENS WHATSAPP
-- ========================================
CREATE TABLE whatsapp_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    user_id UUID REFERENCES usuarios(id),
    message_id VARCHAR(100),
    from_phone VARCHAR(20),
    to_phone VARCHAR(20),
    message TEXT NOT NULL,
    type VARCHAR(20) DEFAULT 'text' CHECK (type IN ('text', 'image', 'document', 'template')),
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'read', 'failed', 'received')),
    direction VARCHAR(10) CHECK (direction IN ('inbound', 'outbound')),
    error TEXT,
    timestamp TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ========================================
-- TABELA DE PREFERÊNCIAS DE PAGAMENTO
-- ========================================
CREATE TABLE payment_preferences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    preference_id VARCHAR(100) NOT NULL,
    external_reference VARCHAR(200) NOT NULL,
    plano VARCHAR(20) NOT NULL,
    billing_cycle VARCHAR(10) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    payment_id VARCHAR(100),
    approved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ========================================
-- TABELA DE ASSINATURAS
-- ========================================
CREATE TABLE assinaturas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    plano VARCHAR(20) NOT NULL,
    billing_cycle VARCHAR(10) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    payment_id VARCHAR(100),
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'expired')),
    starts_at TIMESTAMP WITH TIME ZONE NOT NULL,
    ends_at TIMESTAMP WITH TIME ZONE NOT NULL,
    cancelled_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ========================================
-- ÍNDICES PARA PERFORMANCE
-- ========================================

-- Índices da tabela empresas
CREATE INDEX idx_empresas_plano ON empresas(plano);
CREATE INDEX idx_empresas_status ON empresas(status);

-- Índices da tabela usuarios
CREATE INDEX idx_usuarios_email ON usuarios(email);
CREATE INDEX idx_usuarios_empresa_id ON usuarios(empresa_id);
CREATE INDEX idx_usuarios_ativo ON usuarios(ativo);

-- Índices da tabela leads
CREATE INDEX idx_leads_empresa_id ON leads(empresa_id);
CREATE INDEX idx_leads_status ON leads(status);
CREATE INDEX idx_leads_origem ON leads(origem);
CREATE INDEX idx_leads_created_at ON leads(created_at);
CREATE INDEX idx_leads_email ON leads(email);

-- Índices da tabela deals
CREATE INDEX idx_deals_empresa_id ON deals(empresa_id);
CREATE INDEX idx_deals_lead_id ON deals(lead_id);
CREATE INDEX idx_deals_estagio ON deals(estagio);
CREATE INDEX idx_deals_created_at ON deals(created_at);

-- Índices da tabela conversas
CREATE INDEX idx_conversas_empresa_id ON conversas(empresa_id);
CREATE INDEX idx_conversas_user_id ON conversas(user_id);
CREATE INDEX idx_conversas_created_at ON conversas(created_at);

-- Índices da tabela ai_usage_logs
CREATE INDEX idx_ai_usage_logs_user_id ON ai_usage_logs(user_id);
CREATE INDEX idx_ai_usage_logs_empresa_id ON ai_usage_logs(empresa_id);
CREATE INDEX idx_ai_usage_logs_tipo ON ai_usage_logs(tipo);
CREATE INDEX idx_ai_usage_logs_created_at ON ai_usage_logs(created_at);

-- Índices da tabela whatsapp_messages
CREATE INDEX idx_whatsapp_empresa_id ON whatsapp_messages(empresa_id);
CREATE INDEX idx_whatsapp_status ON whatsapp_messages(status);
CREATE INDEX idx_whatsapp_direction ON whatsapp_messages(direction);
CREATE INDEX idx_whatsapp_created_at ON whatsapp_messages(created_at);

-- Índices da tabela payment_preferences
CREATE INDEX idx_payment_empresa_id ON payment_preferences(empresa_id);
CREATE INDEX idx_payment_external_reference ON payment_preferences(external_reference);
CREATE INDEX idx_payment_status ON payment_preferences(status);

-- Índices da tabela assinaturas
CREATE INDEX idx_assinaturas_empresa_id ON assinaturas(empresa_id);
CREATE INDEX idx_assinaturas_status ON assinaturas(status);
CREATE INDEX idx_assinaturas_ends_at ON assinaturas(ends_at);

-- ========================================
-- ROW LEVEL SECURITY (RLS)
-- ========================================

-- Habilitar RLS em todas as tabelas
ALTER TABLE empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversas ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE assinaturas ENABLE ROW LEVEL SECURITY;

-- Políticas de segurança
-- Empresas
CREATE POLICY "Empresas visíveis para usuários da mesma empresa" ON empresas
    FOR ALL USING (
        id IN (
            SELECT empresa_id FROM usuarios 
            WHERE id = auth.uid()
        )
    );

-- Usuários
CREATE POLICY "Usuários visíveis para mesma empresa" ON usuarios
    FOR ALL USING (
        empresa_id IN (
            SELECT empresa_id FROM usuarios 
            WHERE id = auth.uid()
        )
    );

-- Leads
CREATE POLICY "Leads visíveis para mesma empresa" ON leads
    FOR ALL USING (
        empresa_id IN (
            SELECT empresa_id FROM usuarios 
            WHERE id = auth.uid()
        )
    );

-- Deals
CREATE POLICY "Deals visíveis para mesma empresa" ON deals
    FOR ALL USING (
        empresa_id IN (
            SELECT empresa_id FROM usuarios 
            WHERE id = auth.uid()
        )
    );

-- Outras tabelas seguem o mesmo padrão...
CREATE POLICY "Conversas visíveis para usuário" ON conversas
    FOR ALL USING (user_id = auth.uid());

CREATE POLICY "AI Logs visíveis para mesma empresa" ON ai_usage_logs
    FOR ALL USING (
        empresa_id IN (
            SELECT empresa_id FROM usuarios 
            WHERE id = auth.uid()
        )
    );

CREATE POLICY "WhatsApp visível para mesma empresa" ON whatsapp_messages
    FOR ALL USING (
        empresa_id IN (
            SELECT empresa_id FROM usuarios 
            WHERE id = auth.uid()
        )
    );

CREATE POLICY "Payments visível para usuário" ON payment_preferences
    FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Assinaturas visíveis para mesma empresa" ON assinaturas
    FOR ALL USING (
        empresa_id IN (
            SELECT empresa_id FROM usuarios 
            WHERE id = auth.uid()
        )
    );

-- ========================================
-- TRIGGERS E FUNÇÕES
-- ========================================

-- Função para atualizar updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers para updated_at
CREATE TRIGGER update_empresas_updated_at BEFORE UPDATE ON empresas
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_usuarios_updated_at BEFORE UPDATE ON usuarios
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_leads_updated_at BEFORE UPDATE ON leads
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_deals_updated_at BEFORE UPDATE ON deals
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_assinaturas_updated_at BEFORE UPDATE ON assinaturas
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ========================================
-- DADOS INICIAIS (OPCIONAL)
-- ========================================

-- Inserir empresa admin (descomentar para teste)
-- INSERT INTO empresas (nome, email, plano, status) 
-- VALUES ('Empresa Demo', 'demo@kirax.com', 'professional', 'active');

-- Inserir usuário admin (descomentar para teste)
-- INSERT INTO usuarios (nome, email, senha, empresa_id, role, plano)
-- VALUES ('Admin Demo', 'admin@kirax.com', '$2b$12$hashedpassword', (SELECT id FROM empresas WHERE nome = 'Empresa Demo'), 'admin', 'professional');
