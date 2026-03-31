# 🚀 Kirax CRM Backend

Backend completo para o CRM SaaS Kirax com integração de IA, WhatsApp e sistema de pagamentos.

## 📋 Funcionalidades

- ✅ **Autenticação JWT** com sistema multi-tenant
- ✅ **Gestão de Leads** e Pipeline de Vendas
- ✅ **Integração Google Gemini API** para IA
- ✅ **WhatsApp Business API** para automação
- ✅ **Mercado Pago** para pagamentos recorrentes
- ✅ **Dashboard Analytics** em tempo real
- ✅ **Rate Limiting** e segurança avançada
- ✅ **Supabase** como banco de dados PostgreSQL

## 🛠️ Stack Tecnológico

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Banco de Dados**: Supabase (PostgreSQL)
- **IA**: Google Gemini API
- **WhatsApp**: Meta Cloud API
- **Pagamentos**: Mercado Pago
- **Autenticação**: JWT + bcrypt
- **Validação**: Joi
- **Segurança**: Helmet, CORS, Rate Limiting

## 📦 Instalação

### Pré-requisitos

- Node.js 18+ instalado
- Conta no [Supabase](https://supabase.com)
- Chave da [Google Gemini API](https://makersuite.google.com/app/apikey)
- Conta [Meta Developer](https://developers.facebook.com) para WhatsApp
- Conta [Mercado Pago](https://mercadopago.com.br)

### 1. Clonar e Instalar Dependências

```bash
cd kirax-backend
npm install
```

### 2. Configurar Variáveis de Ambiente

```bash
cp .env.example .env
```

Edite o arquivo `.env` com suas credenciais:

```env
# Configurações do Servidor
PORT=3000
NODE_ENV=development

# Supabase
SUPABASE_URL=sua_url_supabase
SUPABASE_ANON_KEY=sua_chave_anon
SUPABASE_SERVICE_KEY=sua_chave_servico

# JWT
JWT_SECRET=seu_secreto_super_forte
JWT_EXPIRES_IN=7d

# Google Gemini API
GEMINI_API_KEY=sua_chave_gemini

# WhatsApp API
WHATSAPP_PHONE_NUMBER_ID=seu_phone_id
WHATSAPP_ACCESS_TOKEN=seu_access_token
WHATSAPP_WEBHOOK_VERIFY_TOKEN=seu_token_webhook

# Mercado Pago
MERCADO_PAGO_ACCESS_TOKEN=seu_token_mp
MERCADO_PAGO_WEBHOOK_URL=https://seu_domínio.com/api/payment/webhook

# Frontend
FRONTEND_URL=http://localhost:3001
ALLOWED_ORIGINS=http://localhost:3001
```

### 3. Configurar Banco de Dados

1. Crie um novo projeto no Supabase
2. Execute o script `database/setup.sql` no SQL Editor do Supabase
3. Configure o Row Level Security (RLS) conforme o script

### 4. Executar o Servidor

```bash
# Desenvolvimento
npm run dev

# Produção
npm start
```

O servidor estará rodando em `http://localhost:3000`

## 🔧 Configuração das APIs

### Google Gemini API

1. Acesse [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Crie uma nova API Key
3. Adicione ao `.env` como `GEMINI_API_KEY`

### WhatsApp Business API

1. Crie um app no [Meta Developers](https://developers.facebook.com)
2. Configure WhatsApp Business API
3. Obtenha Phone Number ID e Access Token
4. Configure webhook em `/api/whatsapp/webhook`

### Mercado Pago

1. Crie conta no [Mercado Pago](https://mercadopago.com.br)
2. Obtenha Access Token
3. Configure webhook URL nas configurações
4. Adicione credenciais ao `.env`

## 📚 Endpoints da API

### Autenticação

```
POST /api/auth/register     - Registrar usuário
POST /api/auth/login        - Login
GET  /api/auth/verify       - Verificar token
POST /api/auth/logout       - Logout
```

### CRM

```
GET    /api/crm/leads              - Listar leads
POST   /api/crm/leads              - Criar lead
PUT    /api/crm/leads/:id          - Atualizar lead
DELETE /api/crm/leads/:id          - Deletar lead
GET    /api/crm/deals              - Listar negócios
POST   /api/crm/deals              - Criar negócio
GET    /api/crm/dashboard/stats    - Estatísticas
```

### Inteligência Artificial

```
POST /api/ai/chat                  - Chat com IA
POST /api/ai/embeddings            - Gerar embeddings
POST /api/ai/sentiment-analysis    - Análise de sentimento
POST /api/ai/followup-suggestions  - Sugestões de follow-up
```

### WhatsApp

```
POST /api/whatsapp/send-message    - Enviar mensagem
GET  /api/whatsapp/messages        - Listar mensagens
GET  /api/whatsapp/stats           - Estatísticas
POST /api/whatsapp/webhook         - Webhook (Meta)
GET  /api/whatsapp/webhook         - Verificação webhook
```

### Pagamentos

```
POST /api/payment/create-preference    - Criar pagamento
POST /api/payment/webhook               - Webhook Mercado Pago
GET  /api/payment/plans                - Listar planos
GET  /api/payment/subscription-status  - Status assinatura
GET  /api/payment/history              - Histórico
```

## 🔐 Segurança

- **Rate Limiting**: 100 requisições por 15 minutos
- **Rate Limiting Strict**: 5 requisições por minuto (endpoints sensíveis)
- **JWT**: Tokens com expiração configurável
- **CORS**: Configurado para domínios específicos
- **Helmet**: Headers de segurança
- **Input Validation**: Validação com Joi
- **Password Hashing**: bcrypt com salt rounds
- **Row Level Security**: Proteção no nível de banco

## 📊 Monitoramento

### Health Check

```bash
GET /api/health
```

Retorna:
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "version": "1.0.0",
  "environment": "development"
}
```

### Logs de Uso da IA

O sistema registra automaticamente:
- Quantidade de tokens utilizados
- Tipo de operação (chat, embedding, analysis)
- Usuário e empresa
- Timestamp

## 🚀 Deploy

### Vercel (Recomendado)

1. Instale Vercel CLI: `npm i -g vercel`
2. Configure variáveis de ambiente no painel Vercel
3. Deploy: `vercel --prod`

### Railway

1. Conecte repositório no Railway
2. Configure variáveis de ambiente
3. Deploy automático

### Docker

```bash
# Build
docker build -t kirax-backend .

# Run
docker run -p 3000:3000 --env-file .env kirax-backend
```

## 📝 Estrutura do Projeto

```
src/
├── config/
│   ├── supabase.js     # Configuração Supabase
│   └── gemini.js       # Configuração Gemini API
├── controllers/        # Controllers (se necessário)
├── middleware/
│   ├── auth.js         # Middleware de autenticação
│   ├── rateLimiter.js  # Rate limiting
│   └── errorHandler.js # Tratamento de erros
├── routes/
│   ├── auth.js         # Rotas de autenticação
│   ├── crm.js          # Rotas do CRM
│   ├── ai.js           # Rotas de IA
│   ├── whatsapp.js     # Rotas WhatsApp
│   └── payment.js      # Rotas de pagamentos
├── services/           # Serviços externos
├── utils/              # Utilitários
└── server.js           # Servidor principal
```

## 🧪 Testes

```bash
# Rodar testes
npm test

# Testes com coverage
npm run test:coverage
```

## 🤝 Contribuição

1. Fork o projeto
2. Crie branch: `git checkout -b feature/nova-funcionalidade`
3. Commit: `git commit -m 'Add nova funcionalidade'`
4. Push: `git push origin feature/nova-funcionalidade`
5. Pull Request

## 📄 Licença

MIT License - veja arquivo [LICENSE](LICENSE) para detalhes.

## 🆘 Suporte

- 📧 Email: suporte@kirax.com
- 📱 WhatsApp: +55 11 99999-9999
- 📖 Documentação: [docs.kirax.com](https://docs.kirax.com)

---

**Desenvolvido com ❤️ pela equipe Kirax**
