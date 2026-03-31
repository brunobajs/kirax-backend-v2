const jwt = require('jsonwebtoken');
const supabase = require('../config/supabase');

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET não está definido nas variáveis de ambiente');
}

// Middleware de autenticação
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ 
        error: 'Token de autenticação não fornecido' 
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Verificar se o usuário ainda existe e está ativo
    const { data: user, error } = await supabase
      .from('usuarios')
      .select('*')
      .eq('id', decoded.userId)
      .eq('ativo', true)
      .single();

    if (error || !user) {
      return res.status(401).json({ 
        error: 'Usuário inválido ou inativo' 
      });
    }

    // Adicionar informações do usuário na requisição
    req.user = {
      id: user.id,
      email: user.email,
      nome: user.nome,
      empresa_id: user.empresa_id,
      plano: user.plano,
      role: user.role
    };

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(403).json({ 
        error: 'Token inválido' 
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(403).json({ 
        error: 'Token expirado' 
      });
    }

    console.error('Erro na autenticação:', error);
    return res.status(500).json({ 
      error: 'Erro interno de autenticação' 
    });
  }
};

// Middleware para verificar se é admin
const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ 
      error: 'Acesso negado. Permissão de administrador necessária.' 
    });
  }
  next();
};

// Middleware para verificar plano do usuário
const requirePlan = (planosPermitidos) => {
  return (req, res, next) => {
    if (!planosPermitidos.includes(req.user.plano)) {
      return res.status(403).json({ 
        error: 'Plano não autorizado para esta funcionalidade',
        plano_atual: req.user.plano,
        planos_necessarios: planosPermitidos
      });
    }
    next();
  };
};

module.exports = {
  authenticateToken,
  requireAdmin,
  requirePlan
};
