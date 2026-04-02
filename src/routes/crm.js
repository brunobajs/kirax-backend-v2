const express = require('express');
const Joi = require('joi');
const { v4: uuidv4 } = require('uuid');
const { authenticateToken } = require('../middleware/auth');
const supabase = require('../config/supabase');

const router = express.Router();

// Schemas de validação
const leadSchema = Joi.object({
  nome: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().optional(),
  telefone: Joi.string().optional(),
  empresa: Joi.string().max(100).optional(),
  cargo: Joi.string().max(100).optional(),
  origem: Joi.string().valid('website', 'whatsapp', 'indicacao', 'email', 'social', 'outro').default('outro'),
  status: Joi.string().valid('novo', 'contatado', 'reuniao_agendada', 'proposta_enviada', 'negociacao', 'ganho', 'perdido').default('novo'),
  valor: Joi.number().min(0).optional(),
  observacoes: Joi.string().max(2000).optional(),
  tags: Joi.array().items(Joi.string().max(50)).optional()
});

const dealSchema = Joi.object({
  lead_id: Joi.string().uuid().required(),
  titulo: Joi.string().min(2).max(200).required(),
  descricao: Joi.string().max(2000).optional(),
  valor: Joi.number().min(0).required(),
  estagio: Joi.string().valid('lead', 'qualificacao', 'proposta', 'negociacao', 'fechamento', 'ganho', 'perdido').default('lead'),
  probabilidade: Joi.number().min(0).max(100).default(0),
  data_prevista_fechamento: Joi.date().optional(),
  produtos: Joi.array().items(
    Joi.object({
      nome: Joi.string().required(),
      quantidade: Joi.number().integer().min(1).required(),
      valor_unitario: Joi.number().min(0).required()
    })
  ).optional()
});

// ===== LEADS =====

// Listar leads
router.get('/leads', authenticateToken, async (req, res, next) => {
  try {
    const { 
      limit = 20, 
      offset = 0, 
      status, 
      origem, 
      search,
      ordenar_por = 'created_at',
      ordem = 'desc'
    } = req.query;

    let query = supabase
      .from('leads')
      .select('*')
      .eq('empresa_id', req.user.empresa_id)
      .order(ordenar_por, { ascending: ordem === 'asc' })
      .limit(parseInt(limit))
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    if (status) {
      query = query.eq('status', status);
    }

    if (origem) {
      query = query.eq('origem', origem);
    }

    if (search) {
      query = query.or(`nome.ilike.%${search}%,email.ilike.%${search}%,empresa.ilike.%${search}%`);
    }

    const { data: leads, error } = await query;

    if (error) throw error;

    // Contar total para paginação
    const { count } = await supabase
      .from('leads')
      .select('*', { count: 'exact', head: true })
      .eq('empresa_id', req.user.empresa_id);

    res.json({
      leads,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: count,
        pages: Math.ceil(count / parseInt(limit))
      }
    });

  } catch (error) {
    next(error);
  }
});

// Criar lead
router.post('/leads', authenticateToken, async (req, res, next) => {
  try {
    const { error, value } = leadSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: error.details.map(d => d.message)
      });
    }

    const { data: lead, error: insertError } = await supabase
      .from('leads')
      .insert({
        ...value,
        id: uuidv4(),
        empresa_id: req.user.empresa_id,
        created_by: req.user.id,
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (insertError) throw insertError;

    res.status(201).json({
      message: 'Lead criado com sucesso',
      lead
    });

  } catch (error) {
    next(error);
  }
});

// Atualizar lead
router.put('/leads/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { error, value } = leadSchema.validate(req.body);

    if (error) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: error.details.map(d => d.message)
      });
    }

    // Verificar se lead pertence à empresa
    const { data: existingLead } = await supabase
      .from('leads')
      .select('id')
      .eq('id', id)
      .eq('empresa_id', req.user.empresa_id)
      .single();

    if (!existingLead) {
      return res.status(404).json({
        error: 'Lead não encontrado'
      });
    }

    const { data: lead, error: updateError } = await supabase
      .from('leads')
      .update({
        ...value,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) throw updateError;

    res.json({
      message: 'Lead atualizado com sucesso',
      lead
    });

  } catch (error) {
    next(error);
  }
});

// Deletar lead
router.delete('/leads/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;

    // Verificar se lead pertence à empresa
    const { data: existingLead } = await supabase
      .from('leads')
      .select('id')
      .eq('id', id)
      .eq('empresa_id', req.user.empresa_id)
      .single();

    if (!existingLead) {
      return res.status(404).json({
        error: 'Lead não encontrado'
      });
    }

    const { error: deleteError } = await supabase
      .from('leads')
      .delete()
      .eq('id', id);

    if (deleteError) throw deleteError;

    res.json({
      message: 'Lead deletado com sucesso'
    });

  } catch (error) {
    next(error);
  }
});

// ===== NEGÓCIOS (DEALS) =====

// Listar negócios
router.get('/deals', authenticateToken, async (req, res, next) => {
  try {
    const { 
      limit = 20, 
      offset = 0, 
      estagio,
      ordenar_por = 'created_at',
      ordem = 'desc'
    } = req.query;

    let query = supabase
      .from('deals')
      .select(`
        *,
        leads (
          nome,
          email,
          empresa
        )
      `)
      .eq('empresa_id', req.user.empresa_id)
      .order(ordenar_por, { ascending: ordem === 'asc' })
      .limit(parseInt(limit))
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    if (estagio) {
      query = query.eq('estagio', estagio);
    }

    const { data: deals, error } = await query;

    if (error) throw error;

    res.json({
      deals,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: deals.length
      }
    });

  } catch (error) {
    next(error);
  }
});

// Criar negócio
router.post('/deals', authenticateToken, async (req, res, next) => {
  try {
    const { error, value } = dealSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: error.details.map(d => d.message)
      });
    }

    // Verificar se lead pertence à empresa
    const { data: lead } = await supabase
      .from('leads')
      .select('id')
      .eq('id', value.lead_id)
      .eq('empresa_id', req.user.empresa_id)
      .single();

    if (!lead) {
      return res.status(404).json({
        error: 'Lead não encontrado'
      });
    }

    const { data: deal, error: insertError } = await supabase
      .from('deals')
      .insert({
        ...value,
        id: uuidv4(),
        empresa_id: req.user.empresa_id,
        created_by: req.user.id,
        created_at: new Date().toISOString()
      })
      .select(`
        *,
        leads (
          nome,
          email,
          empresa
        )
      `)
      .single();

    if (insertError) throw insertError;

    res.status(201).json({
      message: 'Negócio criado com sucesso',
      deal
    });

  } catch (error) {
    next(error);
  }
});

// ===== DASHBOARD =====

// Estatísticas do dashboard
router.get('/dashboard/stats', authenticateToken, async (req, res, next) => {
  try {
    const startDate = req.query.start_date || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    
    // Leads por status
    const { data: leadsByStatus } = await supabase
      .from('leads')
      .select('status')
      .eq('empresa_id', req.user.empresa_id)
      .gte('created_at', startDate);

    // Negócios por estágio
    const { data: dealsByStage } = await supabase
      .from('deals')
      .select('estagio, valor')
      .eq('empresa_id', req.user.empresa_id);

    // Funil de vendas
    const { data: funnel } = await supabase
      .from('deals')
      .select('estagio, valor, created_at')
      .eq('empresa_id', req.user.empresa_id)
      .gte('created_at', startDate);

    // Métricas financeiras
    const totalDealsValue = dealsByStage?.reduce((sum, deal) => sum + (deal.valor || 0), 0) || 0;
    const wonDeals = dealsByStage?.filter(d => d.estagio === 'ganho') || [];
    const totalWon = wonDeals.reduce((sum, deal) => sum + (deal.valor || 0), 0);

    // Processar dados
    const statusCounts = {};
    leadsByStatus?.forEach(lead => {
      statusCounts[lead.status] = (statusCounts[lead.status] || 0) + 1;
    });

    const stageCounts = {};
    const stageValues = {};
    dealsByStage?.forEach(deal => {
      stageCounts[deal.estagio] = (stageCounts[deal.estagio] || 0) + 1;
      stageValues[deal.estagio] = (stageValues[deal.estagio] || 0) + (deal.valor || 0);
    });

    res.json({
      period: 'últimos 30 dias',
      leads: {
        total: leadsByStatus?.length || 0,
        by_status: statusCounts
      },
      deals: {
        total: dealsByStage?.length || 0,
        total_value: totalDealsValue,
        by_stage: {
          counts: stageCounts,
          values: stageValues
        },
        won: {
          count: wonDeals.length,
          value: totalWon
        },
        conversion_rate: leadsByStatus?.length > 0 ? ((wonDeals.length / leadsByStatus.length) * 100).toFixed(2) : 0
      }
    });

  } catch (error) {
    next(error);
  }
});

// ===== ALIASES PARA COMPATIBILIDADE COM FRONTEND =====

// Pipeline (Funil de Vendas)
router.get('/pipeline', authenticateToken, async (req, res, next) => {
  try {
    const { data: deals, error } = await supabase
      .from('deals')
      .select(`
        *,
        leads (
          nome,
          email,
          empresa
        )
      `)
      .eq('empresa_id', req.user.empresa_id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ deals });
  } catch (error) {
    next(error);
  }
});

// Despesas do Vendedor (Proxy para Finance)
router.get('/expenses', authenticateToken, async (req, res, next) => {
  try {
    const { data: expenses, error } = await supabase
      .from('transacoes')
      .select(`
        *,
        usuarios (
          nome
        )
      `)
      .eq('empresa_id', req.user.empresa_id)
      .eq('tipo', 'despesa')
      .order('data_transacao', { ascending: false });

    if (error) throw error;
    res.json({ expenses });
  } catch (error) {
    next(error);
  }
});

// Gestão de Cargas (Proxy para Logística)
router.get('/cargas', authenticateToken, async (req, res, next) => {
  try {
    const { data: cargas, error } = await supabase
      .from('cargas')
      .select('*')
      .eq('empresa_id', req.user.empresa_id)
      .order('updated_at', { ascending: false });

    if (error) throw error;
    res.json({ cargas });  // Corrigido: era { loads }, frontend espera { cargas }
  } catch (error) {
    next(error);
  }
});

// Campanhas de Marketing
router.get('/campaigns', authenticateToken, async (req, res, next) => {
  try {
    const { data: campaigns, error } = await supabase
      .from('campanhas')
      .select('*')
      .eq('empresa_id', req.user.empresa_id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json({ campaigns: campaigns || [] });
  } catch (error) {
    next(error);
  }
});

router.post('/campaigns', authenticateToken, async (req, res, next) => {
  try {
    const { nome, mensagem, canal } = req.body;
    if (!nome || !mensagem) {
      return res.status(400).json({ error: 'nome e mensagem são obrigatórios' });
    }
    const { data, error } = await supabase
      .from('campanhas')
      .insert({
        nome,
        mensagem,
        canal: canal || 'whatsapp',
        empresa_id: req.user.empresa_id,
        status: 'ativa',
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ campaign: data });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
