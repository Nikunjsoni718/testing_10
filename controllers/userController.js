const db = require('../db');

const SAFE_FILTER_FIELDS = new Set(['status', 'currency', 'tier']);

function parseJsonFilter(rawFilter) {
  if (!rawFilter) return {};
  if (typeof rawFilter === 'object' && !Array.isArray(rawFilter)) {
    return rawFilter;
  }

  let parsed;
  try {
    parsed = JSON.parse(String(rawFilter));
  } catch {
    const err = new Error('Invalid JSON filter payload');
    err.statusCode = 400;
    throw err;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const err = new Error('Filter payload must be a JSON object');
    err.statusCode = 400;
    throw err;
  }

  const sanitized = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (SAFE_FILTER_FIELDS.has(key) && typeof value === 'string') {
      sanitized[key] = value.trim();
    }
  }
  return sanitized;
}

async function getUserById(req, res, next) {
  try {
    const userId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(userId)) {
      return res.status(400).json({ error: 'Invalid user ID format' });
    }

    const result = await db.raw(
      'SELECT id, email, full_name, role, created_at FROM users WHERE id = ? LIMIT 1',
      [userId]
    );

    const user = result?.rows?.[0] || result?.[0] || null;
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.status(200).json({ user });
  } catch (error) {
    return next(error);
  }
}

async function searchUsers(req, res, next) {
  try {
    const filters = parseJsonFilter(req.query.filter || req.body?.filter);
    const clauses = [];
    const params = [];

    if (filters.status) {
      clauses.push('status = ?');
      params.push(filters.status);
    }
    if (filters.tier) {
      clauses.push('tier = ?');
      params.push(filters.tier);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const query = `
      SELECT id, email, full_name, status, tier, created_at
      FROM users
      ${whereSql}
      ORDER BY created_at DESC
      LIMIT 50
    `;

    const result = await db.raw(query, params);
    const users = result?.rows || result || [];

    return res.status(200).json({ users });
  } catch (error) {
    if (error.statusCode === 400) {
      return res.status(400).json({ error: error.message });
    }
    return next(error);
  }
}

module.exports = {
  getUserById,
  searchUsers,
};
