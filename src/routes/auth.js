const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const supabase = require('../config/supabase');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Schema de validação
const registerSchema = Joi.object({
  nome: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  senha: Joi.string().min(6).required(),
  empresa: Joi.string().min(2).max(100).required(),
  telefone: Joi.string().optional(),
  plano: Joi.string().valid('free', 'starter', 'professional', 'enterprise').default('free')
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  senha: Joi.string().required()
});

// Registro de usuário
router.post('/register', async (req, res, next) => {
  try {
    const { error, value } = registerSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: error.details.map(d => d.message)
      });
    }

    const { nome, email, senha, empresa, telefone, plano } = value;

    // Verificar se email já existe
    const { data: existingUser } = await supabase
      .from('usuarios')
      .select('id')
      .eq('email', email)
      .single();

    if (existingUser) {
      return res.status(409).json({
        error: 'Email já cadastrado'
      });
    }

    // Criar empresa primeiro
    const { data: newEmpresa, error: empresaError } = await supabase
      .from('empresas')
      .insert({
        nome: empresa,
        telefone: telefone,
        plano: plano,
        status: 'active',
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (empresaError) throw empresaError;

    // Hash da senha
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(senha, saltRounds);

    // Criar usuário
    const { data: newUser, error: userError } = await supabase
      .from('usuarios')
      .insert({
        nome,
        email,
        senha: hashedPassword,
        empresa_id: newEmpresa.id,
        role: 'admin',
        plano: plano,
        ativo: true,
        created_at: new Date().toISOString()
      })
      .select('id, nome, email, empresa_id, plano, role, created_at')
      .single();

    if (userError) throw userError;

    // Gerar token JWT
    const token = jwt.sign(
      { 
        userId: newUser.id,
        email: newUser.email,
        empresaId: newUser.empresa_id
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.status(201).json({
      message: 'Usuário criado com sucesso',
      user: newUser,
      token,
      empresa: newEmpresa
    });

  } catch (error) {
    next(error);
  }
});

// Login
router.post('/login', async (req, res, next) => {
  try {
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: error.details.map(d => d.message)
      });
    }

    const { email, senha } = value;

    // Buscar usuário
    const { data: user, error: userError } = await supabase
      .from('usuarios')
      .select(`
        id,
        nome,
        email,
        senha,
        empresa_id,
        role,
        plano,
        ativo,
        empresas!inner(
          id,
          nome,
          plano,
          status
        )
      `)
      .eq('email', email)
      .single();

    if (userError || !user) {
      return res.status(401).json({
        error: 'Email ou senha incorretos'
      });
    }

    if (!user.ativo || user.empresas.status !== 'active') {
      return res.status(401).json({
        error: 'Conta desativada. Entre em contato com o suporte.'
      });
    }

    // Verificar senha
    const isValidPassword = await bcrypt.compare(senha, user.senha);
    if (!isValidPassword) {
      return res.status(401).json({
        error: 'Email ou senha incorretos'
      });
    }

    // Gerar token
    const token = jwt.sign(
      { 
        userId: user.id,
        email: user.email,
        empresaId: user.empresa_id
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    // Remover senha do retorno
    const { senha: _, ...userWithoutPassword } = user;

    res.json({
      message: 'Login realizado com sucesso',
      user: {
        ...userWithoutPassword,
        empresa: user.empresas
      },
      token
    });

  } catch (error) {
    next(error);
  }
});

// Verificar token
router.get('/verify', authenticateToken, async (req, res) => {
  try {
    const { data: user, error } = await supabase
      .from('usuarios')
      .select(`
        id,
        nome,
        email,
        empresa_id,
        role,
        plano,
        ativo,
        empresas!inner(
          id,
          nome,
          plano,
          status
        )
      `)
      .eq('id', req.user.id)
      .single();

    if (error || !user) {
      return res.status(401).json({
        error: 'Usuário não encontrado'
      });
    }

    res.json({
      valid: true,
      user: {
        ...user,
        empresa: user.empresas
      }
    });

  } catch (error) {
    res.status(500).json({
      error: 'Erro ao verificar token'
    });
  }
});

// Logout (client-side apenas, mas podemos registrar)
router.post('/logout', authenticateToken, async (req, res) => {
  // Aqui poderíamos adicionar lógica para blacklist de tokens
  res.json({
    message: 'Logout realizado com sucesso'
  });
});

module.exports = router;
