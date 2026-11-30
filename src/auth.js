const crypto = require('node:crypto');

const SESSION_COOKIE_NAME = 'wevo_session';
const SESSION_TTL_DAYS = 14;
const SESSION_TTL_SECONDS = SESSION_TTL_DAYS * 24 * 60 * 60;
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

// In-process rate-limit buckets (key -> timestamps[])
const rateLimitBuckets = new Map();
let lastSessionCleanupMs = 0;

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value || ''), 'utf8').digest('hex');
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const plain = String(password || '');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password, storedHash) {
  const parts = String(storedHash || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex || expectedHex.length !== 128) return false;
  try {
    const derivedBuf = crypto.scryptSync(String(password || ''), salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

function generateOpaqueSessionToken() {
  return `wevo_${crypto.randomBytes(32).toString('hex')}`;
}

function parseCookies(cookieHeader = '') {
  const out = {};
  const raw = String(cookieHeader || '').trim();
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function buildSessionSetCookie(rawToken, { isProduction = process.env.NODE_ENV === 'production', clear = false } = {}) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${clear ? '' : encodeURIComponent(String(rawToken || ''))}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax'
  ];
  if (clear) {
    parts.push('Max-Age=0');
    parts.push('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  } else {
    parts.push(`Max-Age=${SESSION_TTL_SECONDS}`);
  }
  if (isProduction) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function checkAuthRateLimit(bucketKey, { maxAttempts = 15, windowMs = 60 * 1000 } = {}) {
  const now = Date.now();
  const key = String(bucketKey || 'anon');
  const existing = (rateLimitBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (existing.length >= maxAttempts) {
    rateLimitBuckets.set(key, existing);
    return { allowed: false, retryAfterSeconds: Math.ceil((windowMs - (now - existing[0])) / 1000) };
  }
  existing.push(now);
  rateLimitBuckets.set(key, existing);
  if (rateLimitBuckets.size > 2000) {
    for (const [k, arr] of rateLimitBuckets.entries()) {
      if (!arr.length || now - arr[arr.length - 1] >= windowMs) {
        rateLimitBuckets.delete(k);
      }
    }
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

function verifySameOriginCsrf(req) {
  const method = String((req && req.method) || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return { ok: true };
  }
  const headers = (req && req.headers) || {};
  const origin = headers.origin ? String(headers.origin).trim() : '';
  const host = headers.host ? String(headers.host).trim() : '';
  if (origin && host) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host.toLowerCase() !== host.toLowerCase()) {
        return {
          ok: false,
          status: 403,
          code: 'CSRF_ORIGIN_MISMATCH',
          message: 'Permintaan lintas-origin (Cross-Origin) ditolak demi keamanan sesi.'
        };
      }
    } catch {
      return {
        ok: false,
        status: 403,
        code: 'CSRF_INVALID_ORIGIN',
        message: 'Header Origin tidak valid.'
      };
    }
  }
  return { ok: true };
}

function cleanupExpiredSessions(db, force = false) {
  const nowMs = Date.now();
  if (!force && nowMs - lastSessionCleanupMs < 5 * 60 * 1000) return 0;
  lastSessionCleanupMs = nowMs;
  const nowIso = new Date(nowMs).toISOString();
  const res = db
    .prepare('DELETE FROM sessions WHERE expires_at <= ? OR revoked_at IS NOT NULL')
    .run(nowIso);
  return Number((res && res.changes) || 0);
}

function listUserWorkspaces(db, userId) {
  return db
    .prepare(
      `SELECT w.id, w.name, w.plan_tier, w.monthly_article_quota, w.articles_used, wm.role
       FROM workspace_memberships wm
       JOIN workspaces w ON w.id = wm.workspace_id
       WHERE wm.user_id = ? AND wm.status = 'active' AND w.status = 'active'
       ORDER BY wm.created_at ASC`
    )
    .all(userId);
}

function createSession(db, { userId, ipAddress = '', userAgent = '', ttlSeconds = SESSION_TTL_SECONDS } = {}) {
  cleanupExpiredSessions(db);
  const rawToken = generateOpaqueSessionToken();
  const tokenHash = sha256Hex(rawToken);
  const csrfToken = crypto.randomBytes(16).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);
  const sessionId = `ses_${crypto.randomBytes(8).toString('hex')}`;

  db.prepare(
    `INSERT INTO sessions (
      id, user_id, token_sha256, csrf_token, ip_address, user_agent, expires_at, revoked_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)`
  ).run(
    sessionId,
    userId,
    tokenHash,
    csrfToken,
    String(ipAddress || '').slice(0, 120),
    String(userAgent || '').slice(0, 255),
    expiresAt.toISOString(),
    now.toISOString()
  );

  return {
    sessionId,
    rawToken,
    csrfToken,
    expiresAt: expiresAt.toISOString()
  };
}

function revokeSessionByToken(db, rawToken) {
  if (!rawToken) return false;
  const tokenHash = sha256Hex(rawToken);
  const nowIso = new Date().toISOString();
  const res = db
    .prepare('UPDATE sessions SET revoked_at = ? WHERE token_sha256 = ? AND revoked_at IS NULL')
    .run(nowIso, tokenHash);
  return Number((res && res.changes) || 0) > 0;
}

function resolveSessionFromRequest(db, req) {
  cleanupExpiredSessions(db);
  const headers = (req && req.headers) || {};
  const cookies = parseCookies(headers.cookie || '');
  const rawToken = cookies[SESSION_COOKIE_NAME] || '';
  if (!rawToken || rawToken.length < 24) {
    return null;
  }

  const tokenHash = sha256Hex(rawToken);
  const nowIso = new Date().toISOString();
  const row = db
    .prepare(
      `SELECT s.id as session_id, s.user_id, s.csrf_token, s.expires_at,
              u.email, u.full_name, u.status as user_status
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_sha256 = ? AND s.revoked_at IS NULL AND s.expires_at > ?`
    )
    .get(tokenHash, nowIso);

  if (!row || row.user_status !== 'active') {
    return null;
  }

  const workspaces = listUserWorkspaces(db, row.user_id);
  return {
    sessionId: row.session_id,
    userId: row.user_id,
    csrfToken: row.csrf_token,
    expiresAt: row.expires_at,
    rawToken,
    user: {
      id: row.user_id,
      email: row.email,
      fullName: row.full_name
    },
    workspaces,
    defaultWorkspaceId: workspaces[0] ? workspaces[0].id : null
  };
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function validateEmailFormat(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function registerUserAccount(db, { email, fullName, password, workspaceName = '' } = {}) {
  const cleanEmail = normalizeEmail(email);
  const cleanName = String(fullName || '').trim();
  const rawPass = String(password || '');

  if (!validateEmailFormat(cleanEmail)) {
    const err = new Error('Format alamat email tidak valid.');
    err.status = 400;
    err.code = 'INVALID_EMAIL';
    throw err;
  }
  if (cleanName.length < 2 || cleanName.length > 120) {
    const err = new Error('Nama lengkap wajib diisi (2–120 karakter).');
    err.status = 400;
    err.code = 'INVALID_FULL_NAME';
    throw err;
  }
  if (rawPass.length < 8 || rawPass.length > 128) {
    const err = new Error('Kata sandi wajib minimal 8 karakter.');
    err.status = 400;
    err.code = 'WEAK_PASSWORD';
    throw err;
  }

  const existing = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(cleanEmail);
  if (existing) {
    const err = new Error('Email sudah terdaftar. Silakan masuk menggunakan akun Anda.');
    err.status = 409;
    err.code = 'EMAIL_ALREADY_EXISTS';
    throw err;
  }

  const userId = `usr_${crypto.randomBytes(8).toString('hex')}`;
  const workspaceId = `wks_${crypto.randomBytes(8).toString('hex')}`;
  const membershipId = `mem_${crypto.randomBytes(8).toString('hex')}`;
  const resolvedWksName = String(workspaceName || '').trim() || `Workspace ${cleanName}`;
  const now = new Date().toISOString();
  const passwordHash = hashPassword(rawPass);

  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    db.prepare(
      `INSERT INTO users (id, email, full_name, password_hash, status, failed_login_count, locked_until, created_at)
       VALUES (?, ?, ?, ?, 'active', 0, NULL, ?)`
    ).run(userId, cleanEmail, cleanName, passwordHash, now);

    db.prepare(
      `INSERT INTO workspaces (id, name, owner_user_id, plan_tier, monthly_article_quota, articles_used, status, created_at)
       VALUES (?, ?, ?, 'pro_local_seo', 500, 0, 'active', ?)`
    ).run(workspaceId, resolvedWksName, userId, now);

    db.prepare(
      `INSERT INTO workspace_memberships (id, workspace_id, user_id, role, status, created_at)
       VALUES (?, ?, ?, 'owner', 'active', ?)`
    ).run(membershipId, workspaceId, userId, now);

    db.prepare(
      `INSERT INTO audit_logs (id, workspace_id, actor_user_id, action, target_type, target_id, metadata_json, created_at)
       VALUES (?, ?, ?, 'auth.register', 'user', ?, ?, ?)`
    ).run(
      `aud_${crypto.randomBytes(6).toString('hex')}`,
      workspaceId,
      userId,
      userId,
      JSON.stringify({ email: cleanEmail, workspaceId }),
      now
    );

    db.exec('COMMIT;');
  } catch (e) {
    db.exec('ROLLBACK;');
    throw e;
  }

  const workspaces = listUserWorkspaces(db, userId);
  return {
    user: { id: userId, email: cleanEmail, fullName: cleanName },
    workspaces,
    defaultWorkspaceId: workspaceId
  };
}

function authenticateUserLogin(db, { email, password } = {}) {
  const cleanEmail = normalizeEmail(email);
  const rawPass = String(password || '');

  if (!cleanEmail || !rawPass) {
    const err = new Error('Email dan kata sandi wajib diisi.');
    err.status = 400;
    err.code = 'MISSING_CREDENTIALS';
    throw err;
  }

  const userRow = db
    .prepare(
      `SELECT id, email, full_name, password_hash, status, failed_login_count, locked_until
       FROM users WHERE lower(email) = ?`
    )
    .get(cleanEmail);

  if (!userRow || userRow.status !== 'active') {
    // Perform dummy scrypt work to mitigate user-enumeration timing side-channels
    hashPassword(rawPass, '00000000000000000000000000000000');
    const err = new Error('Email atau kata sandi salah.');
    err.status = 401;
    err.code = 'INVALID_CREDENTIALS';
    throw err;
  }

  if (userRow.locked_until) {
    const lockedUntilMs = Date.parse(userRow.locked_until);
    if (Number.isFinite(lockedUntilMs) && lockedUntilMs > Date.now()) {
      const waitMinutes = Math.max(1, Math.ceil((lockedUntilMs - Date.now()) / 60000));
      const err = new Error(`Akun dikunci sementara karena terlalu banyak percobaan gagal. Coba lagi dalam ${waitMinutes} menit.`);
      err.status = 423;
      err.code = 'ACCOUNT_LOCKED';
      throw err;
    }
  }

  const valid = verifyPassword(rawPass, userRow.password_hash);
  if (!valid) {
    const nextFails = Number(userRow.failed_login_count || 0) + 1;
    const lockIso = nextFails >= MAX_FAILED_LOGIN_ATTEMPTS
      ? new Date(Date.now() + LOCKOUT_DURATION_MS).toISOString()
      : null;
    db.prepare('UPDATE users SET failed_login_count = ?, locked_until = ? WHERE id = ?').run(
      nextFails,
      lockIso,
      userRow.id
    );
    const err = new Error('Email atau kata sandi salah.');
    err.status = 401;
    err.code = 'INVALID_CREDENTIALS';
    throw err;
  }

  if (userRow.failed_login_count > 0 || userRow.locked_until) {
    db.prepare('UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE id = ?').run(userRow.id);
  }

  const workspaces = listUserWorkspaces(db, userRow.id);
  return {
    user: {
      id: userRow.id,
      email: userRow.email,
      fullName: userRow.full_name
    },
    workspaces,
    defaultWorkspaceId: workspaces[0] ? workspaces[0].id : null
  };
}

module.exports = {
  SESSION_COOKIE_NAME,
  SESSION_TTL_DAYS,
  SESSION_TTL_SECONDS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  sha256Hex,
  hashPassword,
  verifyPassword,
  generateOpaqueSessionToken,
  parseCookies,
  buildSessionSetCookie,
  checkAuthRateLimit,
  verifySameOriginCsrf,
  cleanupExpiredSessions,
  listUserWorkspaces,
  createSession,
  revokeSessionByToken,
  resolveSessionFromRequest,
  registerUserAccount,
  authenticateUserLogin
};
