const crypto = require('crypto');
const db = require('../config/db');

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

async function createSession(userId) {
  const rawSessionToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawSessionToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.query(
    `INSERT INTO user_sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt]
  );

  return {
    token: rawSessionToken,
    expiresAt,
  };
}

async function verifySession(rawSessionToken) {
  if (!rawSessionToken || typeof rawSessionToken !== 'string') {
    return null;
  }

  const tokenHash = hashToken(rawSessionToken);
  const result = await db.query(
    `SELECT user_id, expires_at
     FROM user_sessions
     WHERE token_hash = $1 AND expires_at > NOW()`,
    [tokenHash]
  );

  return result.rows[0] || null;
}

async function revokeSession(rawSessionToken) {
  if (!rawSessionToken || typeof rawSessionToken !== 'string') {
    return false;
  }

  const tokenHash = hashToken(rawSessionToken);
  const result = await db.query(
    `DELETE FROM user_sessions
     WHERE token_hash = $1`,
    [tokenHash]
  );

  return result.rowCount > 0;
}

module.exports = {
  hashToken,
  createSession,
  verifySession,
  revokeSession,
};
