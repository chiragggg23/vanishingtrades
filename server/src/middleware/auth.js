import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { User } from '../models/index.js';
import { fail, isObjectId, MSG } from '../utils/http.js';
import { plain } from '../utils/http.js';

/** Tokens carry the user's tokenVersion; logging out bumps it, which revokes them. */
export const signToken = (userId, tokenVersion = 0) =>
  jwt.sign({ sub: String(userId), tv: tokenVersion }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
    algorithm: 'HS256',
  });

/**
 * Require a valid token. The user is loaded from the database on every request, so a paused
 * account is rejected immediately, not when its token expires.
 */
export async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) fail(401, MSG.auth);
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      fail(401, MSG.auth);
    }
    if (!isObjectId(payload.sub)) fail(401, MSG.auth);
    const user = await User.findById(payload.sub).lean();
    if (!user) fail(401, MSG.auth);
    // A token from before the last logout is no longer valid.
    if ((payload.tv ?? 0) !== (user.tokenVersion ?? 0)) fail(401, MSG.auth);
    if (user.active === false) fail(403, MSG.paused, { code: 'ACCOUNT_PAUSED' });
    req.user = plain(user);
    next();
  } catch (err) {
    next(err);
  }
}

/** The active user a token belongs to (signature, expiry, token version), or null. */
export async function userFromToken(token) {
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
  if (!isObjectId(payload.sub)) return null;
  const user = await User.findById(payload.sub).lean();
  if (!user || (payload.tv ?? 0) !== (user.tokenVersion ?? 0) || user.active === false) return null;
  return user;
}

/**
 * Public routes that show more to a signed-in owner or reviewer: sets req.user when a valid
 * token is sent, and otherwise carries on as an anonymous visitor (never fails the request).
 */
export async function optionalAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return next();
    const payload = jwt.verify(header.slice(7), config.jwtSecret, { algorithms: ['HS256'] });
    if (!isObjectId(payload.sub)) return next();
    const user = await User.findById(payload.sub).lean();
    if (user && (payload.tv ?? 0) === (user.tokenVersion ?? 0) && user.active !== false)
      req.user = plain(user);
  } catch {
    /* an unreadable token is treated as no token on public routes */
  }
  next();
}

/** Role lock, enforced on the server. Use after requireAuth. */
export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!roles.includes(req.user?.role))
      return next(Object.assign(new Error(MSG.role), { status: 403 }));
    next();
  };

/** requireAuth + requireRole in one. */
export const auth = (...roles) =>
  roles.length ? [requireAuth, requireRole(...roles)] : [requireAuth];
