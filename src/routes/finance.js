const express = require('express');
const Joi = require('joi');
const { v4: uuidv4 } = require('uuid');
const { authenticateToken } = require('../middleware/auth');
const supabase = require('../config/supabase');

const router = express.Router();

// Schema de validação para transações
const transactionSchema = Joi.object({
  tipo: Joi.string().valid('receita', 'despesa').required(),
  descricao: Joi.string().min(3).max(255).required(),
  valor: Joi.number().precision(2).positive().required(),
  categoria: Joi.string().max(50).optional(),
  metodo: Joi.string().max(50).optional(),
  data_transacao: Joi.date().iso().default(() => new Date().toISOString())
});

// ===== TRANSAÇÕES =====

// Listar transações
router.get('/transactions', authenticateToken, async (req, res, next) => {
  try {
    const { 
      limit = 20, 
      offset = 0, 
      tipo, 
      categoria,
      start_date,
      end_date,
      ordenar_por = 'data_transacao',
      ordem = 'desc'
    } = req.query;

    let query = supabase
      .from('transacoes')
      .select('*')
      .eq('empresa_id', req.user.empresa_id)
      .order(ordenar_por, { ascending: ordem === 'asc' })
      .limit(parseInt(limit))
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    if (tipo) {
      query = query.eq('tipo', tipo);
    }

    if (categoria) {
      query = query.eq('categoria', categoria);
    }

    if (start_date) {
      query = query.gte('data_transacao', start_date);
    }

    if (end_date) {
      query = query.lte('data_transacao', end_date);
    }

    const { data: transactions, error } = await query;

    if (error) throw error;

    // Contar total para paginação
    const { count } = await supabase
      .from('transacoes')
      .select('*', { count: 'exact', head: true })
      .eq('empresa_id', req.user.empresa_id);

    res.json({
      transactions,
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

// Criar transação
router.post('/transactions', authenticateToken, async (req, res, next) => {
  try {
    const { error, value } = transactionSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: error.details.map(d => d.message)
      });
    }

    const { data: transaction, error: insertError } = await supabase
      .from('transacoes')
      .insert({
        ...value,
        id: uuidv4(),
        empresa_id: req.user.empresa_id,
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (insertError) throw insertError;

    res.status(201).json({
      message: 'Transação registrada com sucesso',
      transaction
    });

  } catch (error) {
    next(error);
  }
});

// Atualizar transação
router.put('/transactions/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { error, value } = transactionSchema.validate(req.body);

    if (error) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: error.details.map(d => d.message)
      });
    }

    // Verificar se pertence à empresa
    const { data: existing } = await supabase
      .from('transacoes')
      .select('id')
      .eq('id', id)
      .eq('empresa_id', req.user.empresa_id)
      .single();

    if (!existing) {
      return res.status(404).json({ error: 'Transação não encontrada' });
    }

    const { data: transaction, error: updateError } = await supabase
      .from('transacoes')
      .update(value)
      .eq('id', id)
      .select()
      .single();

    if (updateError) throw updateError;

    res.json({
      message: 'Transação atualizada com sucesso',
      transaction
    });

  } catch (error) {
    next(error);
  }
});

// Deletar transação
router.delete('/transactions/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;

    // Verificar se pertence à empresa
    const { data: existing } = await supabase
      .from('transacoes')
      .select('id')
      .eq('id', id)
      .eq('empresa_id', req.user.empresa_id)
      .single();

    if (!existing) {
      return res.status(404).json({ error: 'Transação não encontrada' });
    }

    const { error: deleteError } = await supabase
      .from('transacoes')
      .delete()
      .eq('id', id);

    if (deleteError) throw deleteError;

    res.json({ message: 'Transação removida com sucesso' });

  } catch (error) {
    next(error);
  }
});

// Estatísticas Financeiras
router.get('/dashboard/stats', authenticateToken, async (req, res, next) => {
  try {
    const period = req.query.period || '30d';
    const days = period === '30d' ? 30 : period === '7d' ? 7 : 90;
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

    const { data: transactions, error } = await supabase
      .from('transacoes')
      .select('tipo, valor, data_transacao, categoria')
      .eq('empresa_id', req.user.empresa_id)
      .gte('data_transacao', startDate);

    if (error) throw error;

    let totalReceita = 0;
    let totalDespesa = 0;
    const byCategory = {};

    transactions.forEach(t => {
      const valor = parseFloat(t.valor);
      if (t.tipo === 'receita') {
        totalReceita += valor;
      } else {
        totalDespesa += valor;
      }

      const cat = t.categoria || 'Outros';
      if (!byCategory[cat]) byCategory[cat] = { receita: 0, despesa: 0 };
      byCategory[cat][t.tipo] += valor;
    });

    res.json({
      period: `últimos ${days} dias`,
      summary: {
        receita: totalReceita,
        despesa: totalDespesa,
        saldo: totalReceita - totalDespesa
      },
      by_category: byCategory,
      transaction_count: transactions.length
    });

  } catch (error) {
    next(error);
  }
});

module.exports = router;
