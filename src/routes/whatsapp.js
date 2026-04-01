const express = require('express');
const axios = require('axios');
const Joi = require('joi');
const { authenticateToken } = require('../middleware/auth');
const supabase = require('../config/supabase');

const router = express.Router();

// Configurações da Z-API (Substituindo Meta)
const ZAPI_INSTANCE = process.env.WHATSAPP_PHONE_NUMBER_ID; // Reaproveitando variável para Instance ID
const ZAPI_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;        // Reaproveitando variável para Token
const ZAPI_URL = `https://api.z-api.io/instances/${ZAPI_INSTANCE}/token/${ZAPI_TOKEN}`;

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

    let zapiEndpoint = `${ZAPI_URL}/send-text`;
    let zapiPayload = {
      phone: to,
      message: message
    };

    if (type === 'media' || type === 'image') {
       zapiEndpoint = `${ZAPI_URL}/send-image`;
       zapiPayload = {
         phone: to,
         image: message // URL da imagem
       };
    }

    try {
      const response = await axios.post(zapiEndpoint, zapiPayload, {
        headers: { 'Content-Type': 'application/json' }
      });

      const zapiMessageId = response.data.messageId || response.data.id;

      // Salvar mensagem no banco
      await supabase
        .from('whatsapp_messages')
        .insert({
          empresa_id: req.user.empresa_id,
          user_id: req.user.id,
          message_id: zapiMessageId,
          to: to,
          message: message,
          type: type,
          status: 'sent',
          direction: 'outbound',
          created_at: new Date().toISOString()
        });

      res.json({
        success: true,
        message_id: zapiMessageId,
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

// Webhook para receber mensagens da Z-API
router.post('/webhook', async (req, res) => {
  try {
    const data = req.body;
    console.log('Webhook Z-API recebido:', JSON.stringify(data, null, 2));

    // Z-API envia o tipo de evento no campo 'type' (ex: ReceivedMessage)
    if (data.type === 'ReceivedMessage') {
        const from = data.phone;
        const text = data.text?.message || data.caption || "Mensagem de Mídia";
        const messageId = data.messageId;
        const instanceId = data.instanceId;

        // Encontrar empresa pelo instanceId (armazenado no banco)
        const { data: empresa } = await supabase
          .from('empresas')
          .select('id, nome')
          .eq('whatsapp_phone_id', instanceId) // Usando campo existente para instanceId
          .single();

        if (empresa) {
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
              created_at: new Date().toISOString()
            });
        }
    }

    res.status(200).send('OK');

  } catch (error) {
    console.error('Erro no webhook Z-API:', error);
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
