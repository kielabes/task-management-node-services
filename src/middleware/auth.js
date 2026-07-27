const jwt = require('jsonwebtoken');
const logger = require('../config/logger');

/**
 * Validates the JWT issued by Laravel (tymon/jwt-auth, HS256, shared secret).
 * On success, attaches { id, role, name, email } to req.user.
 */
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Unauthenticated' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

    req.user = {
      id: payload.sub,
      role: payload.role,
      name: payload.name,
      email: payload.email,
    };

    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expired' });
    }
    logger.warn('JWT verification failed', { error: err.message });
    return res.status(401).json({ message: 'Token invalid' });
  }
}

/**
 * Usage: requireRole('admin', 'manager')
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Unauthenticated' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden - insufficient role' });
    }
    return next();
  };
}

module.exports = { authenticate, requireRole };
