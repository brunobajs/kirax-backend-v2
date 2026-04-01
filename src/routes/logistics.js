const express = require('express');
const Joi = require('joi');
const { v4: uuidv4 } = require('uuid');
const { authenticateToken } = require('../middleware/auth');
const supabase = require('../config/supabase');

const router = express.Router();

// Schemas de validação
const productSchema = Joi.object({
  nome: Joi.string().min(2).max(100).required(),
  peso_kg: Joi.number().min(0).optional(),
  sku: Joi.string().max(50).optional(),
  estoque_atual: Joi.number().integer().min(0).default(0),
  estoque_minimo: Joi.number().integer().min(0).default(10),
  preco_venda: Joi.number().min(0).optional(),
  unidades_por_palete: Joi.number().integer().min(1).optional(),
  paletes_por_caminhao: Joi.number().integer().min(1).default(14)
});

const loadSchema = Joi.object({
  cidade: Joi.string().min(2).max(100).required(),
  status: Joi.string().valid('aberta', 'fechada', 'em_transito').default('aberta'),
  paletes_atuais: Joi.number().min(0).default(0),
  paletes_maximos: Joi.number().integer().min(1).default(14)
});

// ===== PRODUTOS =====

// Listar produtos
router.get('/products', authenticateToken, async (req, res, next) => {
  try {
    const { 
      limit = 20, 
      offset = 0, 
      search,
      stock_status // 'low', 'normal'
    } = req.query;

    let query = supabase
      .from('produtos')
      .select('*')
      .eq('empresa_id', req.user.empresa_id)
      .order('nome', { ascending: true })
      .limit(parseInt(limit))
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    if (search) {
      query = query.or(`nome.ilike.%${search}%,sku.ilike.%${search}%`);
    }

    const { data: products, error } = await query;

    if (error) throw error;

    let result = products;
    if (stock_status === 'low') {
      result = products.filter(p => p.estoque_atual <= p.estoque_minimo);
    }

    res.json({ products: result });

  } catch (error) {
    next(error);
  }
});

// Criar produto
router.post('/products', authenticateToken, async (req, res, next) => {
  try {
    const { error, value } = productSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { data: product, error: insertError } = await supabase
      .from('produtos')
      .insert({
        ...value,
        id: uuidv4(),
        empresa_id: req.user.empresa_id,
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (insertError) throw insertError;

    res.status(201).json({ product });

  } catch (error) {
    next(error);
  }
});

// Atualizar produto
router.put('/products/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { error, value } = productSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { data: product, error: updateError } = await supabase
      .from('produtos')
      .update(value)
      .eq('id', id)
      .eq('empresa_id', req.user.empresa_id)
      .select()
      .single();

    if (updateError) throw updateError;

    res.json({ product });

  } catch (error) {
    next(error);
  }
});

// ===== CARGAS =====

// Listar cargas
router.get('/loads', authenticateToken, async (req, res, next) => {
  try {
    const { data: loads, error } = await supabase
      .from('cargas')
      .select('*')
      .eq('empresa_id', req.user.empresa_id)
      .order('updated_at', { ascending: false });

    if (error) throw error;

    res.json({ loads });

  } catch (error) {
    next(error);
  }
});

// Criar carga
router.post('/loads', authenticateToken, async (req, res, next) => {
  try {
    const { error, value } = loadSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { data: load, error: insertError } = await supabase
      .from('cargas')
      .insert({
        ...value,
        id: uuidv4(),
        empresa_id: req.user.empresa_id,
        updated_at: new Date().toISOString()
      })
      .select()
      .single();

    if (insertError) throw insertError;

    res.status(201).json({ load });

  } catch (error) {
    next(error);
  }
});

// Atualizar carga
router.put('/loads/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { error, value } = loadSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { data: load, error: updateError } = await supabase
      .from('cargas')
      .update({
        ...value,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .eq('empresa_id', req.user.empresa_id)
      .select()
      .single();

    if (updateError) throw updateError;

    res.json({ load });

  } catch (error) {
    next(error);
  }
});

module.exports = router;
