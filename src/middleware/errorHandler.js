const errorHandler = (err, req, res, next) => {
  console.error('Erro detalhado:', {
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  });

  // Erros de validação do Joi
  if (err.isJoi) {
    return res.status(400).json({
      error: 'Dados inválidos',
      details: err.details.map(detail => ({
        campo: detail.path.join('.'),
        mensagem: detail.message
      }))
    });
  }

  // Erros do Supabase
  if (err.code) {
    switch (err.code) {
      case 'PGRST116':
        return res.status(404).json({
          error: 'Recurso não encontrado'
        });
      case 'PGRST301':
        return res.status(403).json({
          error: 'Acesso negado'
        });
      case '23505':
        return res.status(409).json({
          error: 'Registro duplicado'
        });
      default:
        return res.status(400).json({
          error: 'Erro de banco de dados',
          code: err.code
        });
    }
  }

  // Erros personalizados
  if (err.status) {
    return res.status(err.status).json({
      error: err.message
    });
  }

  // Erro genérico em produção
  if (process.env.NODE_ENV === 'production') {
    res.status(500).json({
      error: 'Erro interno do servidor'
    });
  } else {
    // Em desenvolvimento, mostra o erro completo
    res.status(500).json({
      error: 'Erro interno do servidor',
      message: err.message,
      stack: err.stack
    });
  }
};

module.exports = errorHandler;
