const authService = require('../services/authService');

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const rawToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

    if (!rawToken) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const session = await authService.verifySession(rawToken);
    if (!session) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    req.user = { id: session.user_id };
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  requireAuth,
};
