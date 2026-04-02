const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const aiProactiveService = require('./services/aiProactiveService');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const crmRoutes = require('./routes/crm');
const aiRoutes = require('./routes/ai');
const whatsappRoutes = require('./routes/whatsapp');
const paymentRoutes = require('./routes/payment');
const financeRoutes = require('./routes/finance');
const logisticsRoutes = require('./routes/logistics');

const errorHandler = require('./middleware/errorHandler');
const rateLimiter = require('./middleware/rateLimiter');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware de segurança e performance
app.use(helmet());
app.use(compression());
app.use(rateLimiter);

// CORS configurado para o frontend com fallback explícito
const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || ['https://kirax-frontend.vercel.app', 'http://localhost:3001'];
app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

// Parser de JSON e arquivos
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Unificação: Servir arquivos estáticos do frontend
app.use(express.static(path.join(__dirname, '../public')));

// Rotas da API
app.use('/api/auth', authRoutes);
app.use('/api/crm', crmRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/whatsapp', whatsappRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/logistics', logisticsRoutes);

// Rota de health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    environment: process.env.NODE_ENV
  });
});

// Problema 5: Rota de diagnóstico de variáveis de ambiente
app.get('/api/debug/env-check', (req, res) => {
  const criticalVars = [
    'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_KEY', 
    'JWT_SECRET', 'GEMINI_API_KEY', 'WHATSAPP_PHONE_NUMBER_ID', 
    'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_WEBHOOK_VERIFY_TOKEN', 
    'MERCADO_PAGO_ACCESS_TOKEN', 'FRONTEND_URL', 'ALLOWED_ORIGINS'
  ];
  
  const status = {};
  criticalVars.forEach(v => {
    status[v] = !!process.env[v];
  });
  
  res.json({
    diagnostics: 'Environment Variable Check',
    vars: status,
    all_ok: criticalVars.every(v => !!process.env[v])
  });
});

// --- Rota interna para o Problema 2 (Sessão de Onboarding) ---
const jwt = require('jsonwebtoken');
app.post('/api/auth/onboarding-session', (req, res) => {
    const { empresa_id } = req.body;
    if (!empresa_id) return res.status(400).json({ error: 'empresa_id obrigatório' });
    
    // Gera um token temporário com escopo de onboarding
    const token = jwt.sign(
        { id: 'onboarding_bot', empresa_id, role: 'technician' },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
    );
    
    res.json({ token });
});

// Middleware de tratamento de erros
app.use(errorHandler);

// Inicialização do servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor Kirax CRM rodando na porta ${PORT}`);
  console.log(`📊 Ambiente: ${process.env.NODE_ENV}`);
  
  // Iniciar motor de IA Proativa
  console.log('🤖 Motor de IA Proativa ativado');
  setInterval(() => {
    aiProactiveService.runGlobalAnalysis();
  }, 6 * 60 * 60 * 1000); // A cada 6 horas
});

module.exports = app;
