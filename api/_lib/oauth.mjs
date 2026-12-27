import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { query, withTx, uuidv4, writeAuditLog, checkRateLimit, recordRateLimitHit } from './db.mjs';
import { jsonOk, jsonErr, parseCookies, setSessionCookie, clientIp } from './auth.mjs';

const OAUTH_TX_COOKIE = 'DHANIS_OAUTH_TX';
const OAUTH_TX_TTL_SEC = 600;
const JWKS_CACHE_TTL_MS = 3600 * 1000;

const jwksCache = new Map();
let schemaEnsured = false;

function getTxSecret() {
  const s = process.env.SESSION_SECRET || '';
  if (s.length >= 16) return s;
  if (process.env.DATABASE_URL) {
    return crypto.createHash('sha256').update(`dhanis-oauth:${process.env.DATABASE_URL}`).digest('hex');
  }
  return 'dhanis-local-dev-oauth-fallback-secret-change-in-prod';
}

function isSecureReq(req) {
  const proto = String(req.headers?.['x-forwarded-proto'] || '').toLowerCase();
  return proto === 'https' || process.env.VERCEL === '1';
}

function getBaseOrigin(req) {
  const appUrl = String(process.env.APP_URL || process.env.PRODUCTION_URL || '').trim().replace(/\/+$/, '');
  const proto = String(req.headers?.['x-forwarded-proto'] || (isSecureReq(req) ? 'https' : 'http')).split(',')[0].trim();
  const host = String(req.headers?.['x-forwarded-host'] || req.headers?.host || '').split(',')[0].trim();
  if (host && (host.endsWith('.vercel.app') || host.startsWith('localhost') || host.startsWith('127.0.0.1'))) {
    return `${proto}://${host}`;
  }
  if (appUrl && /^https?:\/\//i.test(appUrl)) return appUrl;
  if (host) return `${proto}://${host}`;
  return 'https://dhanisproduction.vercel.app';
}

function getOAuthConfig() {
  const googleClientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
  const googleClientSecret = String(process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const appleClientId = String(process.env.APPLE_CLIENT_ID || '').trim();
  const appleTeamId = String(process.env.APPLE_TEAM_ID || '').trim();
  const appleKeyId = String(process.env.APPLE_KEY_ID || '').trim();
  const applePrivateKey = String(process.env.APPLE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();

  return {
    googleEnabled: Boolean(googleClientId && googleClientSecret),
    googleClientId,
    googleClientSecret,
    appleEnabled: Boolean(appleClientId && appleTeamId && appleKeyId && applePrivateKey),
    appleClientId,
    appleTeamId,
    appleKeyId,
    applePrivateKey,
  };
}

function appendSetCookie(res, cookieStr) {
  const prev = res.getHeader('Set-Cookie');
  if (!prev) res.setHeader('Set-Cookie', [cookieStr]);
  else if (Array.isArray(prev)) res.setHeader('Set-Cookie', [...prev, cookieStr]);
  else res.setHeader('Set-Cookie', [String(prev), cookieStr]);
}

function setTxCookie(req, res, provider, payloadObj) {
  const body = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getTxSecret()).update(body).digest('base64url');
  const secure = isSecureReq(req);
  const sameSite = provider === 'apple' && secure ? 'None' : 'Lax';
  const secFlag = secure ? '; Secure' : '';
  appendSetCookie(
    res,
    `${OAUTH_TX_COOKIE}=${encodeURIComponent(`${body}.${sig}`)}; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=${OAUTH_TX_TTL_SEC}${secFlag}`
  );
}

function clearTxCookie(req, res) {
  const secure = isSecureReq(req);
  const secFlag = secure ? '; Secure' : '';
  appendSetCookie(res, `${OAUTH_TX_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secFlag}`);
  if (secure) {
    appendSetCookie(res, `${OAUTH_TX_COOKIE}=; Path=/; HttpOnly; SameSite=None; Max-Age=0; Secure`);
  }
}

function readTxCookie(req) {
  const cookies = parseCookies(req);
  const tok = cookies[OAUTH_TX_COOKIE];
  if (!tok || !tok.includes('.')) return null;
  const parts = tok.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', getTxSecret()).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function safeTimingEqual(aStr, bStr) {
  const a = Buffer.from(String(aStr || ''), 'utf8');
  const b = Buffer.from(String(bStr || ''), 'utf8');
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

function redirect(res, location, status = 302) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Location', location);
  res.status(status).end('');
}

async function readFormEncodedBody(req, maxBytes = 16384) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(req.body)) {
      if (v !== undefined && v !== null) sp.set(k, String(v));
    }
    return sp;
  }
  if (typeof req.body === 'string') {
    return new URLSearchParams(req.body);
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      const err = new Error('Ukuran payload callback OAuth melebihi batas.');
      err.status = 413;
      err.code = 'PAYLOAD_TOO_LARGE';
      throw err;
    }
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
}

async function ensureOAuthTable() {
  if (schemaEnsured) return;
  await query(`
    CREATE TABLE IF NOT EXISTS user_oauth_identities (
      id CHAR(36) PRIMARY KEY,
      user_id CHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      provider VARCHAR(24) NOT NULL,
      provider_subject VARCHAR(191) NOT NULL,
      provider_email VARCHAR(191) NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (provider, provider_subject)
    )
  `);
  await query('CREATE INDEX IF NOT EXISTS idx_oauth_identities_user ON user_oauth_identities(user_id)');
  schemaEnsured = true;
}

async function fetchJwks(url, forceRefresh = false) {
  const cached = jwksCache.get(url);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < JWKS_CACHE_TTL_MS) {
    return cached.keys;
  }
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) {
    throw new Error(`JWKS fetch failed (${r.status})`);
  }
  const json = await r.json();
  const keys = Array.isArray(json?.keys) ? json.keys : [];
  jwksCache.set(url, { keys, fetchedAt: Date.now() });
  return keys;
}

async function verifyIdToken(idToken, { jwksUrl, validIssuers, audience, expectedNonce }) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) throw new Error('Malformed id_token');
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported id_token algorithm or missing kid');
  }

  let keys = await fetchJwks(jwksUrl, false);
  let jwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA');
  if (!jwk) {
    keys = await fetchJwks(jwksUrl, true);
    jwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA');
  }
  if (!jwk) throw new Error('Matching JWKS key not found');

  const pubKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'ascii');
  const sigBuf = Buffer.from(sigB64, 'base64url');
  const validSig = crypto.verify('RSA-SHA256', signingInput, pubKey, sigBuf);
  if (!validSig) throw new Error('Invalid id_token signature');

  const now = Math.floor(Date.now() / 1000);
  if (!validIssuers.includes(payload.iss)) throw new Error('Invalid id_token issuer');
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!aud.includes(audience)) throw new Error('Invalid id_token audience');
  if (!Number.isFinite(Number(payload.exp)) || Number(payload.exp) < now - 30) {
    throw new Error('Expired id_token');
  }
  if (expectedNonce && !safeTimingEqual(payload.nonce, expectedNonce)) {
    throw new Error('Invalid id_token nonce');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Missing id_token sub');
  }

  return payload;
}

function createAppleClientSecret(cfg) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'ES256', kid: cfg.appleKeyId }), 'utf8').toString('base64url');
  const body = Buffer.from(
    JSON.stringify({
      iss: cfg.appleTeamId,
      iat: now,
      exp: now + 300,
      aud: 'https://appleid.apple.com',
      sub: cfg.appleClientId,
    }),
    'utf8'
  ).toString('base64url');
  const signingInput = `${header}.${body}`;
  const sig = crypto.sign('SHA256', Buffer.from(signingInput, 'ascii'), {
    key: cfg.applePrivateKey,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url');
  return `${signingInput}.${sig}`;
}

async function upsertCustomerFromOAuth({ provider, subject, email, emailVerified, fullName, ip }) {
  await ensureOAuthTable();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const safeName = String(fullName || '').trim().slice(0, 120) || (normalizedEmail ? normalizedEmail.split('@')[0] : 'Pelanggan');

  return await withTx(async (client) => {
    const byIdentity = await client.query(
      `SELECT u.id, u.email, u.phone, u.is_active, u.deleted_at,
              r.code AS role_code, r.name AS role_name,
              COALESCE(c.full_name, u.email) AS full_name,
              c.organization_name, c.whatsapp_number
       FROM user_oauth_identities oi
       INNER JOIN users u ON u.id = oi.user_id
       INNER JOIN roles r ON r.id = u.role_id
       LEFT JOIN customers c ON c.user_id = u.id AND c.deleted_at IS NULL
       WHERE oi.provider = $1 AND oi.provider_subject = $2
       LIMIT 1`,
      [provider, subject]
    );

    let row = byIdentity.rows[0] || null;
    if (row) {
      if (row.deleted_at !== null || Number(row.is_active) !== 1) {
        return { errorCode: 'account_disabled' };
      }
      if (['admin', 'staff', 'owner'].includes(row.role_code)) {
        return { errorCode: 'internal_role_blocked' };
      }
      await client.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [row.id]);
      const authUser = {
        id: String(row.id).trim(),
        email: row.email,
        role: row.role_code,
        role_name: row.role_name,
        full_name: row.full_name,
        phone: row.whatsapp_number || row.phone || '',
        organization: row.organization_name || '',
      };
      await writeAuditLog(client, authUser, `LOGIN_OAUTH_${provider.toUpperCase()}`, 'users', authUser.id, null, { provider }, ip);
      return { user: authUser };
    }

    if (normalizedEmail && emailVerified) {
      const byEmail = await client.query(
        `SELECT u.id, u.email, u.phone, u.is_active, u.deleted_at,
                r.code AS role_code, r.name AS role_name,
                COALESCE(c.full_name, u.email) AS full_name,
                c.organization_name, c.whatsapp_number
         FROM users u
         INNER JOIN roles r ON r.id = u.role_id
         LEFT JOIN customers c ON c.user_id = u.id AND c.deleted_at IS NULL
         WHERE LOWER(u.email) = $1
         LIMIT 1`,
        [normalizedEmail]
      );
      row = byEmail.rows[0] || null;
      if (row) {
        if (row.deleted_at !== null || Number(row.is_active) !== 1) {
          return { errorCode: 'account_disabled' };
        }
        if (['admin', 'staff', 'owner'].includes(row.role_code)) {
          return { errorCode: 'internal_role_blocked' };
        }
        await client.query(
          `INSERT INTO user_oauth_identities (id, user_id, provider, provider_subject, provider_email)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (provider, provider_subject) DO NOTHING`,
          [uuidv4(), row.id, provider, subject, normalizedEmail]
        );
        await client.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [row.id]);
        const authUser = {
          id: String(row.id).trim(),
          email: row.email,
          role: row.role_code,
          role_name: row.role_name,
          full_name: row.full_name,
          phone: row.whatsapp_number || row.phone || '',
          organization: row.organization_name || '',
        };
        await writeAuditLog(client, authUser, `LOGIN_OAUTH_${provider.toUpperCase()}`, 'users', authUser.id, null, { provider, linked: true }, ip);
        return { user: authUser };
      }
    }

    if (!normalizedEmail) {
      return { errorCode: 'email_required' };
    }
    if (!emailVerified) {
      return { errorCode: 'email_unverified' };
    }

    const roleRes = await client.query(`SELECT id FROM roles WHERE code = 'customer' LIMIT 1`);
    const roleId = roleRes.rows[0]?.id;
    if (!roleId) return { errorCode: 'oauth_failed' };

    const uid = uuidv4();
    const randomPass = crypto.randomBytes(32).toString('hex');
    const hash = await bcrypt.hash(randomPass, 10);

    await client.query(
      `INSERT INTO users (id, email, phone, password_hash, role_id, is_active, last_login_at)
       VALUES ($1, $2, $3, $4, $5, 1, NOW())`,
      [uid, normalizedEmail, '', hash, roleId]
    );
    await client.query(
      `INSERT INTO customers (id, user_id, full_name, organization_name, whatsapp_number, email, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'Active')`,
      [uuidv4(), uid, safeName, 'Individu', '', normalizedEmail]
    );
    await client.query(
      `INSERT INTO user_oauth_identities (id, user_id, provider, provider_subject, provider_email)
       VALUES ($1, $2, $3, $4, $5)`,
      [uuidv4(), uid, provider, subject, normalizedEmail]
    );
    const authUser = {
      id: uid,
      email: normalizedEmail,
      role: 'customer',
      role_name: 'Customer / Client',
      full_name: safeName,
      phone: '',
      organization: 'Individu',
    };
    await writeAuditLog(client, authUser, `REGISTER_OAUTH_${provider.toUpperCase()}`, 'users', uid, null, { provider }, ip);
    return { user: authUser };
  });
}

export async function handleAuthProviders(req, res) {
  const cfg = getOAuthConfig();
  return jsonOk(res, {
    email: true,
    google: cfg.googleEnabled,
    apple: cfg.appleEnabled,
  });
}

export async function handleOAuthStart(req, res, provider, sp) {
  if (provider !== 'google' && provider !== 'apple') {
    return jsonErr(res, 'PROVIDER_NOT_FOUND', 'Penyedia login tidak dikenali.', 404);
  }
  const mode = sp.get('mode') === 'register' ? 'register' : 'login';
  const ip = clientIp(req);
  const retryAfter = await checkRateLimit('oauth_start', 20, ip);
  if (retryAfter > 0) {
    res.setHeader('Retry-After', String(retryAfter));
    return redirect(res, `/?oauth_error=rate_limited#${mode}`, 302);
  }
  await recordRateLimitHit('oauth_start', 300, ip);

  const cfg = getOAuthConfig();
  if (provider === 'google' && !cfg.googleEnabled) {
    return redirect(res, `/?oauth_error=google_not_configured#${mode}`, 302);
  }
  if (provider === 'apple' && !cfg.appleEnabled) {
    return redirect(res, `/?oauth_error=apple_not_configured#${mode}`, 302);
  }

  const stateTok = crypto.randomBytes(32).toString('base64url');
  const nonce = crypto.randomBytes(32).toString('base64url');
  const origin = getBaseOrigin(req);
  const callbackUrl = `${origin}/api/v1/auth/oauth/${provider}/callback`;

  const txPayload = {
    provider,
    mode,
    state: stateTok,
    nonce,
    exp: Math.floor(Date.now() / 1000) + OAUTH_TX_TTL_SEC,
  };

  if (provider === 'google') {
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    txPayload.codeVerifier = codeVerifier;
    setTxCookie(req, res, provider, txPayload);

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', cfg.googleClientId);
    authUrl.searchParams.set('redirect_uri', callbackUrl);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('state', stateTok);
    authUrl.searchParams.set('nonce', nonce);
    authUrl.searchParams.set('code_challenge', codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('prompt', 'select_account');
    return redirect(res, authUrl.toString(), 302);
  }

  setTxCookie(req, res, provider, txPayload);
  const appleUrl = new URL('https://appleid.apple.com/auth/authorize');
  appleUrl.searchParams.set('client_id', cfg.appleClientId);
  appleUrl.searchParams.set('redirect_uri', callbackUrl);
  appleUrl.searchParams.set('response_type', 'code');
  appleUrl.searchParams.set('response_mode', 'form_post');
  appleUrl.searchParams.set('scope', 'name email');
  appleUrl.searchParams.set('state', stateTok);
  appleUrl.searchParams.set('nonce', nonce);
  return redirect(res, appleUrl.toString(), 302);
}

export async function handleOAuthCallback(req, res, provider, sp) {
  const isPost = String(req.method || 'GET').toUpperCase() === 'POST';
  const redirectStatus = isPost ? 303 : 302;
  const tx = readTxCookie(req);
  clearTxCookie(req, res);

  const fallbackMode = tx?.mode === 'register' ? 'register' : 'login';

  let params = sp;
  if (isPost) {
    try {
      params = await readFormEncodedBody(req);
    } catch {
      return redirect(res, `/?oauth_error=oauth_failed#${fallbackMode}`, redirectStatus);
    }
  }

  const errParam = String(params.get('error') || '').trim();
  if (errParam) {
    const code = errParam === 'access_denied' || errParam === 'user_cancelled_authorize' ? 'cancelled' : 'oauth_failed';
    return redirect(res, `/?oauth_error=${code}#${fallbackMode}`, redirectStatus);
  }

  const now = Math.floor(Date.now() / 1000);
  const stateParam = String(params.get('state') || '');
  if (!tx || tx.provider !== provider || !Number.isFinite(tx.exp) || tx.exp < now || !safeTimingEqual(stateParam, tx.state)) {
    return redirect(res, `/?oauth_error=invalid_state#${fallbackMode}`, redirectStatus);
  }

  const code = String(params.get('code') || '').trim();
  if (!code) {
    return redirect(res, `/?oauth_error=oauth_failed#${fallbackMode}`, redirectStatus);
  }

  const cfg = getOAuthConfig();
  const origin = getBaseOrigin(req);
  const callbackUrl = `${origin}/api/v1/auth/oauth/${provider}/callback`;

  try {
    let idTokenPayload = null;
    let displayName = '';

    if (provider === 'google') {
      if (!cfg.googleEnabled) return redirect(res, `/?oauth_error=google_not_configured#${fallbackMode}`, redirectStatus);
      const tokenBody = new URLSearchParams({
        code,
        client_id: cfg.googleClientId,
        client_secret: cfg.googleClientSecret,
        redirect_uri: callbackUrl,
        grant_type: 'authorization_code',
        code_verifier: String(tx.codeVerifier || ''),
      });
      const tr = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: tokenBody.toString(),
      });
      const tokenJson = await tr.json().catch(() => null);
      if (!tr.ok || !tokenJson?.id_token) {
        return redirect(res, `/?oauth_error=oauth_failed#${fallbackMode}`, redirectStatus);
      }
      idTokenPayload = await verifyIdToken(tokenJson.id_token, {
        jwksUrl: 'https://www.googleapis.com/oauth2/v3/certs',
        validIssuers: ['https://accounts.google.com', 'accounts.google.com'],
        audience: cfg.googleClientId,
        expectedNonce: tx.nonce,
      });
      displayName = String(idTokenPayload.name || idTokenPayload.given_name || '').trim();
    } else {
      if (!cfg.appleEnabled) return redirect(res, `/?oauth_error=apple_not_configured#${fallbackMode}`, redirectStatus);
      const clientSecret = createAppleClientSecret(cfg);
      const tokenBody = new URLSearchParams({
        code,
        client_id: cfg.appleClientId,
        client_secret: clientSecret,
        redirect_uri: callbackUrl,
        grant_type: 'authorization_code',
      });
      const tr = await fetch('https://appleid.apple.com/auth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: tokenBody.toString(),
      });
      const tokenJson = await tr.json().catch(() => null);
      if (!tr.ok || !tokenJson?.id_token) {
        return redirect(res, `/?oauth_error=oauth_failed#${fallbackMode}`, redirectStatus);
      }
      idTokenPayload = await verifyIdToken(tokenJson.id_token, {
        jwksUrl: 'https://appleid.apple.com/auth/keys',
        validIssuers: ['https://appleid.apple.com'],
        audience: cfg.appleClientId,
        expectedNonce: tx.nonce,
      });
      const rawUser = params.get('user');
      if (rawUser) {
        try {
          const parsedUser = JSON.parse(rawUser);
          const fn = String(parsedUser?.name?.firstName || '').trim();
          const ln = String(parsedUser?.name?.lastName || '').trim();
          displayName = `${fn} ${ln}`.trim();
        } catch {
          displayName = '';
        }
      }
    }

    const emailVerified = idTokenPayload.email_verified === true || idTokenPayload.email_verified === 'true';
    const result = await upsertCustomerFromOAuth({
      provider,
      subject: idTokenPayload.sub,
      email: idTokenPayload.email || '',
      emailVerified,
      fullName: displayName,
      ip: clientIp(req),
    });

    if (result.errorCode) {
      return redirect(res, `/?oauth_error=${result.errorCode}#${fallbackMode}`, redirectStatus);
    }

    setSessionCookie(req, res, result.user);
    return redirect(res, `/?oauth=${provider}#my-orders`, redirectStatus);
  } catch (err) {
    console.error('[OAUTH_ERROR]', provider, err?.message || err);
    return redirect(res, `/?oauth_error=oauth_failed#${fallbackMode}`, redirectStatus);
  }
}
