const express = require('express');
const { MercadoPagoConfig, Preference } = require('mercadopago');
const Joi = require('joi');
const { authenticateToken } = require('../middleware/auth');
const supabase = require('../config/supabase');

const router = express.Router();

// Configurar Mercado Pago
const client = new MercadoPagoConfig({
  accessToken: process.env.MERCADO_PAGO_ACCESS_TOKEN
});

// Schema de validação
const upgradeSchema = Joi.object({
  plano: Joi.string().valid('starter', 'professional', 'enterprise').required(),
  billing_cycle: Joi.string().valid('monthly', 'yearly').default('monthly')
});

const preferenceSchema = Joi.object({
  items: Joi.array().items(
    Joi.object({
      title: Joi.string().required(),
      quantity: Joi.number().integer().min(1).required(),
      unit_price: Joi.number().min(0).required(),
      currency_id: Joi.string().default('BRL')
    })
  ).required(),
  payer: Joi.object({
    email: Joi.string().email().required(),
    name: Joi.string().required(),
    identification: Joi.object({
      type: Joi.string().default('CPF'),
      number: Joi.string().required()
    }).required()
  }).required()
});

// Planos e preços
const PLANOS = {
  starter: {
    monthly: 97.00,
    yearly: 970.00,
    features: ['Até 3 usuários', '1.000 leads/mês', 'Chat básico', 'Suporte email']
  },
  professional: {
    monthly: 197.00,
    yearly: 1970.00,
    features: ['Até 10 usuários', '10.000 leads/mês', 'IA avançada', 'WhatsApp', 'Suporte prioritário']
  },
  enterprise: {
    monthly: 497.00,
    yearly: 4970.00,
    features: ['Usuários ilimitados', 'Leads ilimitados', 'IA completa', 'API completa', 'Suporte dedicado']
  }
};

// Criar preferência de pagamento
router.post('/create-preference', authenticateToken, async (req, res, next) => {
  try {
    const { error, value } = upgradeSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: error.details.map(d => d.message)
      });
    }

    const { plano, billing_cycle } = value;
    const preco = PLANOS[plano][billing_cycle];
    const periodo = billing_cycle === 'monthly' ? 'mês' : 'ano';

    const preference = new Preference(client);

    const preferenceData = {
      items: [
        {
          title: `Plano ${plano.charAt(0).toUpperCase() + plano.slice(1)} - Kirax CRM`,
          quantity: 1,
          unit_price: preco,
          currency_id: 'BRL'
        }
      ],
      payer: {
        email: req.user.email,
        name: req.user.nome
      },
      external_reference: `${req.user.empresa_id}_${plano}_${billing_cycle}_${Date.now()}`,
      auto_return: 'approved',
      back_urls: {
        success: `${process.env.FRONTEND_URL}/payment/success`,
        failure: `${process.env.FRONTEND_URL}/payment/failure`,
        pending: `${process.env.FRONTEND_URL}/payment/pending`
      },
      notification_url: `${process.env.MERCADO_PAGO_WEBHOOK_URL}/api/payment/webhook`,
      statement_descriptor: 'Kirax CRM',
      expires: false
    };

    try {
      const result = await preference.create({ body: preferenceData });

      // Salvar preferência no banco
      await supabase
        .from('payment_preferences')
        .insert({
          empresa_id: req.user.empresa_id,
          user_id: req.user.id,
          preference_id: result.id,
          external_reference: preferenceData.external_reference,
          plano: plano,
          billing_cycle: billing_cycle,
          amount: preco,
          status: 'pending',
          created_at: new Date().toISOString()
        });

      res.json({
        preference_id: result.id,
        init_point: result.init_point,
        sandbox_init_point: result.sandbox_init_point,
        plano,
        billing_cycle,
        amount: preco
      });

    } catch (mpError) {
      console.error('Erro Mercado Pago:', mpError);
      res.status(500).json({
        error: 'Erro ao criar preferência de pagamento',
        details: mpError.message
      });
    }

  } catch (error) {
    next(error);
  }
});

// Webhook do Mercado Pago
router.post('/webhook', async (req, res) => {
  try {
    const { type, data } = req.body;

    if (type === 'payment') {
      const paymentId = data.id;

      // Buscar informações do pagamento
      const response = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
        headers: {
          'Authorization': `Bearer ${process.env.MERCADO_PAGO_ACCESS_TOKEN}`
        }
      });

      const payment = await response.json();

      if (payment.status === 'approved') {
        const externalReference = payment.external_reference;
        const [empresaId, plano, billingCycle] = externalReference.split('_');

        // Atualizar status do pagamento
        await supabase
          .from('payment_preferences')
          .update({
            status: 'approved',
            payment_id: paymentId,
            approved_at: new Date().toISOString()
          })
          .eq('external_reference', externalReference);

        // Atualizar plano da empresa
        const expiryDate = new Date();
        if (billingCycle === 'monthly') {
          expiryDate.setMonth(expiryDate.getMonth() + 1);
        } else {
          expiryDate.setFullYear(expiryDate.getFullYear() + 1);
        }

        await supabase
          .from('empresas')
          .update({
            plano: plano,
            billing_cycle: billingCycle,
            plan_expiry_date: expiryDate.toISOString(),
            updated_at: new Date().toISOString()
          })
          .eq('id', empresaId);

        // Atualizar plano dos usuários da empresa
        await supabase
          .from('usuarios')
          .update({
            plano: plano,
            updated_at: new Date().toISOString()
          })
          .eq('empresa_id', empresaId);

        // Criar registro de assinatura
        await supabase
          .from('assinaturas')
          .insert({
            empresa_id: empresaId,
            plano: plano,
            billing_cycle: billingCycle,
            amount: payment.transaction_amount,
            payment_id: paymentId,
            status: 'active',
            starts_at: new Date().toISOString(),
            ends_at: expiryDate.toISOString(),
            created_at: new Date().toISOString()
          });

        console.log(`Pagamento aprovado: Empresa ${empresaId}, Plano ${plano}`);
      }
    }

    res.status(200).send('OK');

  } catch (error) {
    console.error('Erro no webhook Mercado Pago:', error);
    res.status(500).send('ERROR');
  }
});

// Listar planos disponíveis
router.get('/plans', (req, res) => {
  res.json({
    plans: Object.keys(PLANOS).map(plano => ({
      id: plano,
      name: plano.charAt(0).toUpperCase() + plano.slice(1),
      pricing: {
        monthly: PLANOS[plano].monthly,
        yearly: PLANOS[plano].yearly,
        yearly_discount: Math.round(((PLANOS[plano].monthly * 12 - PLANOS[plano].yearly) / (PLANOS[plano].monthly * 12)) * 100)
      },
      features: PLANOS[plano].features
    }))
  });
});

// Verificar status da assinatura
router.get('/subscription-status', authenticateToken, async (req, res, next) => {
  try {
    const { data: empresa } = await supabase
      .from('empresas')
      .select('plano, plan_expiry_date, billing_cycle')
      .eq('id', req.user.empresa_id)
      .single();

    if (!empresa) {
      return res.status(404).json({
        error: 'Empresa não encontrada'
      });
    }

    const isExpired = new Date(empresa.plan_expiry_date) < new Date();
    const daysUntilExpiry = Math.ceil((new Date(empresa.plan_expiry_date) - new Date()) / (1000 * 60 * 60 * 24));

    res.json({
      current_plan: empresa.plano,
      billing_cycle: empresa.billing_cycle,
      expiry_date: empresa.plan_expiry_date,
      is_expired: isExpired,
      days_until_expiry: daysUntilExpiry > 0 ? daysUntilExpiry : 0,
      can_upgrade: empresa.plano !== 'enterprise'
    });

  } catch (error) {
    next(error);
  }
});

// Histórico de pagamentos
router.get('/history', authenticateToken, async (req, res, next) => {
  try {
    const { limit = 20, offset = 0 } = req.query;

    const { data: payments, error } = await supabase
      .from('payment_preferences')
      .select(`
        *,
        assinaturas (
          id,
          status,
          starts_at,
          ends_at
        )
      `)
      .eq('empresa_id', req.user.empresa_id)
      .order('created_at', { ascending: false })
      .limit(parseInt(limit))
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    if (error) throw error;

    res.json({
      payments,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: payments.length
      }
    });

  } catch (error) {
    next(error);
  }
});

module.exports = router;
