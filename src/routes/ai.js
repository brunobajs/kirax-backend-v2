const express = require('express');
const Joi = require('joi');
const { chatWithAI, generateEmbeddings } = require('../config/gemini');
const { authenticateToken, requirePlan } = require('../middleware/auth');
const supabase = require('../config/supabase');

const router = express.Router();

// Schema de validação
const chatSchema = Joi.object({
  message: Joi.string().min(1).max(4000).required(),
  context: Joi.string().max(8000).optional(),
  conversation_id: Joi.string().uuid().optional()
});

const embeddingSchema = Joi.object({
  texts: Joi.array().items(Joi.string().min(1).max(8000)).max(100).required()
});

// Chat com IA
router.post('/chat', authenticateToken, requirePlan(['starter', 'professional', 'enterprise']), async (req, res, next) => {
  try {
    const { error, value } = chatSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: error.details.map(d => d.message)
      });
    }

    const { message, context, conversation_id } = value;

    // Construir contexto personalizado
    let personalizedContext = `Você é um assistente de IA especializado em CRM para a empresa ${req.user.nome}.`;
    
    if (context) {
      personalizedContext += `\n\nContexto adicional: ${context}`;
    }

    // Adicionar informações do usuário ao contexto
    personalizedContext += `\n\nInformações do usuário:
    - Nome: ${req.user.nome}
    - Plano: ${req.user.plano}
    - Empresa ID: ${req.user.empresa_id}
    - Data atual: ${new Date().toLocaleDateString('pt-BR')}`;

    // Registrar uso da IA
    await supabase
      .from('ai_usage_logs')
      .insert({
        user_id: req.user.id,
        empresa_id: req.user.empresa_id,
        tipo: 'chat',
        input_length: message.length,
        created_at: new Date().toISOString()
      });

    // Obter resposta da IA
    const aiResponse = await chatWithAI(message, personalizedContext);

    // Salvar conversa se houver conversation_id
    if (conversation_id) {
      await supabase
        .from('conversas')
        .insert({
          id: conversation_id,
          user_id: req.user.id,
          empresa_id: req.user.empresa_id,
          mensagem: message,
          resposta: aiResponse,
          created_at: new Date().toISOString()
        });
    }

    res.json({
      response: aiResponse,
      conversation_id,
      usage: {
        input_tokens: message.length,
        model: process.env.CHAT_MODEL || 'gemini-1.5-flash'
      }
    });

  } catch (error) {
    next(error);
  }
});

// Gerar embeddings para Knowledge Base
router.post('/embeddings', authenticateToken, requirePlan(['professional', 'enterprise']), async (req, res, next) => {
  try {
    const { error, value } = embeddingSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: error.details.map(d => d.message)
      });
    }

    const { texts } = value;

    // Verificar limite de uso
    const { data: usage } = await supabase
      .from('ai_usage_logs')
      .select('count')
      .eq('user_id', req.user.id)
      .eq('tipo', 'embedding')
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

    const dailyLimit = req.user.plano === 'professional' ? 1000 : 5000;
    if (usage && usage.length >= dailyLimit) {
      return res.status(429).json({
        error: 'Limite diário de embeddings atingido',
        limit: dailyLimit,
        used: usage.length
      });
    }

    // Gerar embeddings para cada texto
    const embeddings = [];
    for (const text of texts) {
      const embedding = await generateEmbeddings(text);
      embeddings.push({
        text,
        embedding
      });

      // Registrar uso
      await supabase
        .from('ai_usage_logs')
        .insert({
          user_id: req.user.id,
          empresa_id: req.user.empresa_id,
          tipo: 'embedding',
          input_length: text.length,
          created_at: new Date().toISOString()
        });
    }

    res.json({
      embeddings,
      count: embeddings.length,
      usage: {
        daily_limit: dailyLimit,
        used_today: usage ? usage.length + embeddings.length : embeddings.length
      }
    });

  } catch (error) {
    next(error);
  }
});

// Análise de sentimentos de leads
router.post('/sentiment-analysis', authenticateToken, async (req, res, next) => {
  try {
    const { text } = req.body;

    if (!text || typeof text !== 'string') {
      return res.status(400).json({
        error: 'Texto é obrigatório para análise de sentimento'
      });
    }

    const prompt = `Analise o sentimento do seguinte texto e responda apenas com um JSON:
    {
      "sentiment": "positivo|negativo|neutro",
      "confidence": 0.0-1.0,
      "emotions": ["emoção1", "emoção2"],
      "summary": "breve resumo da análise"
    }
    
    Texto: "${text}"`;

    const response = await chatWithAI(prompt);

    try {
      const analysis = JSON.parse(response);
      res.json(analysis);
    } catch (parseError) {
      res.json({
        sentiment: 'neutro',
        confidence: 0.5,
        emotions: [],
        summary: response,
        raw_response: response
      });
    }

  } catch (error) {
    next(error);
  }
});

// Sugestões de follow-up para leads
router.post('/followup-suggestions', authenticateToken, async (req, res, next) => {
  try {
    const { lead_info, conversation_history } = req.body;

    if (!lead_info) {
      return res.status(400).json({
        error: 'Informações do lead são obrigatórias'
      });
    }

    const prompt = `Baseado nas informações do lead e histórico de conversas, sugira 3 próximas ações de follow-up.
    
    Informações do Lead: ${JSON.stringify(lead_info)}
    Histórico: ${conversation_history || 'Nenhum'}
    
    Responda em formato JSON:
    {
      "suggestions": [
        {
          "priority": "alta|média|baixa",
          "action": "descrição da ação",
          "timing": "imediato|24h|3d|1sem",
          "channel": "email|whatsapp|telefone|reunião"
        }
      ]
    }`;

    const response = await chatWithAI(prompt);

    try {
      const suggestions = JSON.parse(response);
      res.json(suggestions);
    } catch (parseError) {
      res.json({
        suggestions: [
          {
            priority: "média",
            action: response,
            timing: "24h",
            channel: "email"
          }
        ]
      });
    }

  } catch (error) {
    next(error);
  }
});

// Obter insights proativos gerados por IA
router.get('/insights', authenticateToken, async (req, res, next) => {
  try {
    const { lida, limit = 5 } = req.query;

    let query = supabase
      .from('notificacoes_ia')
      .select('*')
      .eq('empresa_id', req.user.empresa_id)
      .order('created_at', { ascending: false })
      .limit(parseInt(limit));

    if (lida !== undefined) {
      query = query.eq('lida', lida === 'true');
    }

    const { data: insights, error } = await query;

    if (error) throw error;

    res.json({ insights });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
