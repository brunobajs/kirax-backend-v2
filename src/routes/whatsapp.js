const express = require('express');
const axios = require('axios');
const Joi = require('joi');
const { authenticateToken } = require('../middleware/auth');
const supabase = require('../config/supabase');

const router = express.Router();

// Configurações da API Meta
const WHATSAPP_API_VERSION = process.env.WHATSAPP_API_VERSION || 'v18.0';
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
const ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;

// Schema de validação
const messageSchema = Joi.object({
  to: Joi.string().pattern(/^\d+$/).required(),
  message: Joi.string().min(1).max(1000).required(),
  type: Joi.string().valid('text', 'template', 'media').default('text'),
  template_name: Joi.string().when('type', {
    is: 'template',
    then: Joi.required(),
    otherwise: Joi.optional()
  })
});

// Enviar mensagem de texto
router.post('/send-message', authenticateToken, async (req, res, next) => {
  try {
    const { error, value } = messageSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: error.details.map(d => d.message)
      });
    }

    const { to, message, type, template_name } = value;

    // Verificar se empresa tem WhatsApp configurado
    const { data: whatsappConfig, error: configError } = await supabase
      .from('empresas')
      .select('whatsapp_configurado, whatsapp_phone_id')
      .eq('id', req.user.empresa_id)
      .single();

    if (configError || !whatsappConfig?.whatsapp_configurado) {
      return res.status(400).json({
        error: 'WhatsApp não configurado para esta empresa'
      });
    }

    let messageData;

    if (type === 'text') {
      messageData = {
        messaging_product: 'whatsapp',
        to: to,
        type: 'text',
        text: {
          body: message
        }
      };
    } else if (type === 'template') {
      messageData = {
        messaging_product: 'whatsapp',
        to: to,
        type: 'template',
        template: {
          name: template_name,
          language: {
            code: 'pt_BR'
          }
        }
      };
    }

    try {
      const response = await axios.post(
        `https://graph.facebook.com/${WHATSAPP_API_VERSION}/${PHONE_NUMBER_ID}/messages`,
        messageData,
        {
          headers: {
            'Authorization': `Bearer ${ACCESS_TOKEN}`,
            'Content-Type': 'application/json'
          }
        }
      );

      // Salvar mensagem no banco
      await supabase
        .from('whatsapp_messages')
        .insert({
          empresa_id: req.user.empresa_id,
          user_id: req.user.id,
          message_id: response.data.messages[0].id,
          to: to,
          message: message,
          type: type,
          status: 'sent',
          direction: 'outbound',
          created_at: new Date().toISOString()
        });

      res.json({
        success: true,
        message_id: response.data.messages[0].id,
        status: 'sent'
      });

    } catch (apiError) {
      console.error('Erro na API WhatsApp:', apiError.response?.data || apiError.message);
      
      // Salvar tentativa falha
      await supabase
        .from('whatsapp_messages')
        .insert({
          empresa_id: req.user.empresa_id,
          user_id: req.user.id,
          to: to,
          message: message,
          type: type,
          status: 'failed',
          direction: 'outbound',
          error: apiError.response?.data?.error?.message || apiError.message,
          created_at: new Date().toISOString()
        });

      res.status(500).json({
        error: 'Erro ao enviar mensagem WhatsApp',
        details: apiError.response?.data?.error?.message || 'Erro interno'
      });
    }

  } catch (error) {
    next(error);
  }
});

// Webhook para receber mensagens do WhatsApp
router.post('/webhook', async (req, res) => {
  try {
    const data = req.body;

    // Verificar se é uma mensagem
    if (data.object === 'whatsapp_business_account') {
      for (const entry of data.entry) {
        for (const change of entry.changes) {
          if (change.field === 'messages') {
            const messages = change.value.messages;
            
            for (const message of messages) {
              if (message.type === 'text') {
                const from = message.from;
                const text = message.text.body;
                const messageId = message.id;
                const timestamp = message.timestamp;

                // Encontrar empresa pelo número de telefone
                const { data: empresa } = await supabase
                  .from('empresas')
                  .select('id, nome')
                  .eq('whatsapp_phone', from)
                  .single();

                if (empresa) {
                  // Salvar mensagem recebida
                  await supabase
                    .from('whatsapp_messages')
                    .insert({
                      empresa_id: empresa.id,
                      message_id: messageId,
                      from: from,
                      message: text,
                      type: 'text',
                      status: 'received',
                      direction: 'inbound',
                      timestamp: new Date(parseInt(timestamp) * 1000).toISOString(),
                      created_at: new Date().toISOString()
                    });

                  // Opcional: Processar com IA para resposta automática
                  // Isso pode ser implementado como um job separado
                }
              }
            }
          }
        }
      }
    }

    res.status(200).send('EVENT_RECEIVED');

  } catch (error) {
    console.error('Erro no webhook WhatsApp:', error);
    res.status(500).send('ERROR');
  }
});

// Verificação do webhook (Meta requirement)
router.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode && token) {
    if (mode === 'subscribe' && token === process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
      console.log('Webhook verificado com sucesso!');
      res.status(200).send(challenge);
    } else {
      res.sendStatus(403);
    }
  } else {
    res.sendStatus(400);
  }
});

// Listar mensagens
router.get('/messages', authenticateToken, async (req, res, next) => {
  try {
    const { limit = 50, offset = 0, status, direction } = req.query;

    let query = supabase
      .from('whatsapp_messages')
      .select('*')
      .eq('empresa_id', req.user.empresa_id)
      .order('created_at', { ascending: false })
      .limit(parseInt(limit))
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    if (status) {
      query = query.eq('status', status);
    }

    if (direction) {
      query = query.eq('direction', direction);
    }

    const { data: messages, error } = await query;

    if (error) throw error;

    res.json({
      messages,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: messages.length
      }
    });

  } catch (error) {
    next(error);
  }
});

// Estatísticas do WhatsApp
router.get('/stats', authenticateToken, async (req, res, next) => {
  try {
    const { data: stats } = await supabase
      .from('whatsapp_messages')
      .select('status, direction, created_at')
      .eq('empresa_id', req.user.empresa_id)
      .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

    const sent = stats?.filter(m => m.direction === 'outbound' && m.status === 'sent').length || 0;
    const received = stats?.filter(m => m.direction === 'inbound').length || 0;
    const failed = stats?.filter(m => m.status === 'failed').length || 0;

    res.json({
      period: 'últimos 30 dias',
      sent,
      received,
      failed,
      success_rate: sent > 0 ? ((sent / (sent + failed)) * 100).toFixed(2) : 0
    });

  } catch (error) {
    next(error);
  }
});

module.exports = router;
