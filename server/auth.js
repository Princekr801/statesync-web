const crypto = require('crypto');

const SECRET = process.env.JWT_SECRET || 'statesync-dev-secret-2026';

const RBAC_PERMISSIONS = {
  Admin: { canEdit: true, canPublish: true, canResolveConflicts: true, canManageDevices: true },
  Editor: { canEdit: true, canPublish: true, canResolveConflicts: true, canManageDevices: true },
  Reviewer: { canEdit: true, canPublish: false, canResolveConflicts: true, canManageDevices: false },
  Viewer: { canEdit: false, canPublish: false, canResolveConflicts: false, canManageDevices: false }
};

function b64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function fromB64url(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64').toString('utf8');
}

function signToken(payload, expiresInSec = 60 * 60 * 24 * 7) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = b64url(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSec }));
  const sig = b64url(crypto.createHmac('sha256', SECRET).update(`${header}.${body}`).digest());
  return `${header}.${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = b64url(crypto.createHmac('sha256', SECRET).update(`${header}.${body}`).digest());
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(fromB64url(body));
    if (data.exp && data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

function getPermissionsForRole(role = 'Editor') {
  return RBAC_PERMISSIONS[role] || RBAC_PERMISSIONS.Editor;
}

function attachAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const decoded = verifyToken(header.slice(7).trim());
    if (decoded) {
      req.auth = {
        ...decoded,
        permissions: getPermissionsForRole(decoded.role)
      };
      return next();
    }
  }
  req.auth = null;
  next();
}

function requirePermission(permKey) {
  return (req, res, next) => {
    if (!req.auth) return next();
    if (!req.auth.permissions || !req.auth.permissions[permKey]) {
      return res.status(403).json({
        error: `RBAC denied: role "${req.auth.role}" lacks "${permKey}" permission`,
        role: req.auth.role
      });
    }
    next();
  };
}

module.exports = {
  RBAC_PERMISSIONS,
  signToken,
  verifyToken,
  getPermissionsForRole,
  attachAuth,
  requirePermission
};
