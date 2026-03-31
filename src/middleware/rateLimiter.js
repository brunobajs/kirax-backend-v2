const { RateLimiterMemory } = require('rate-limiter-flexible');

const rateLimiter = new RateLimiterMemory({
  keyGenerator: (req) => req.ip,
  points: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  duration: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900, // 15 minutos
});

const rateLimiterStrict = new RateLimiterMemory({
  keyGenerator: (req) => req.ip,
  points: 5,
  duration: 60, // 1 minuto para endpoints sensíveis
});

// Middleware geral de rate limiting
const rateLimitMiddleware = async (req, res, next) => {
  try {
    await rateLimiter.consume(req.ip);
    next();
  } catch (rejRes) {
    const secs = Math.round(rejRes.msBeforeNext / 1000) || 1;
    res.set('Retry-After', String(secs));
    
    res.status(429).json({
      error: 'Muitas requisições. Tente novamente em alguns segundos.',
      retryAfter: secs
    });
  }
};

// Middleware estrito para endpoints sensíveis
const rateLimitStrict = async (req, res, next) => {
  try {
    await rateLimiterStrict.consume(req.ip);
    next();
  } catch (rejRes) {
    const secs = Math.round(rejRes.msBeforeNext / 1000) || 1;
    res.set('Retry-After', String(secs));
    
    res.status(429).json({
      error: 'Muitas tentativas. Aguarde antes de tentar novamente.',
      retryAfter: secs
    });
  }
};

module.exports = rateLimitMiddleware;
