const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../db');

const TTL_PATTERN = /^\d+(s|m|h|d)$/;
const DEFAULT_SESSION_HOURS = 24;

function getJwtConfig() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET environment variable must be configured with at least 32 characters');
  }

  const expiresIn = (process.env.JWT_EXPIRES_IN || '15m').trim();
  if (!TTL_PATTERN.test(expiresIn)) {
    throw new Error(`Invalid JWT_EXPIRES_IN configuration: ${expiresIn}`);
  }

  return { secret, expiresIn };
}

function issueAccessToken(user) {
  const { secret, expiresIn } = getJwtConfig();
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
    },
    secret,
    {
      algorithm: 'HS256',
      expiresIn,
      issuer: process.env.JWT_ISSUER || 'payment-gateway',
    }
  );
}

async function createSession(userId, ipAddress, userAgent) {
  const sessionToken = crypto.randomBytes(32).toString('hex');
  const ttlHours = Number.parseInt(process.env.SESSION_TTL_HOURS || String(DEFAULT_SESSION_HOURS), 10);
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();

  const result = await db.raw(
    `INSERT INTO user_sessions (user_id, session_token, ip_address, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?)
     RETURNING id, expires_at, created_at`,
    [userId, sessionToken, ipAddress, userAgent, expiresAt]
  );

  const row = result?.rows?.[0] || result?.[0] || {};
  return {
    sessionId: row.id,
    token: sessionToken,
    expiresAt: row.expires_at || expiresAt,
  };
}

async function findActiveSession(sessionToken) {
  if (!sessionToken || typeof sessionToken !== 'string') {
    return null;
  }

  const result = await db.raw(
    `SELECT id, user_id, expires_at
     FROM user_sessions
     WHERE session_token = ? AND expires_at > NOW()
     LIMIT 1`,
    [sessionToken]
  );

  return result?.rows?.[0] || result?.[0] || null;
}

async function revokeSession(sessionToken) {
  await db.raw(
    'DELETE FROM user_sessions WHERE session_token = ?',
    [sessionToken]
  );
}

module.exports = {
  issueAccessToken,
  createSession,
  findActiveSession,
  revokeSession,
};
