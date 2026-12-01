// Validates that a user-supplied address points at a Frappe / ERPNext site.
const { net } = require('electron');
const { t } = require('./i18n');

class InstanceError extends Error {}

function normalizeUrl(input) {
  let s = String(input || '').trim();
  if (!s) throw new InstanceError(t('err.enterAddress'));
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;

  let u;
  try {
    u = new URL(s);
  } catch {
    throw new InstanceError(t('err.invalidAddress'));
  }
  if (!['http:', 'https:'].includes(u.protocol) || !u.hostname) {
    throw new InstanceError(t('err.invalidAddress'));
  }
  return u.origin;
}

/**
 * Calls /api/method/ping (public Frappe endpoint that returns {"message":"pong"}).
 * Returns the final origin, following redirects (e.g. http -> https).
 */
async function checkInstance(origin) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await net.fetch(origin + '/api/method/ping', {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new InstanceError(t('err.httpStatus', { status: res.status }));
    }
    const body = await res.json().catch(() => null);
    if (!body || body.message !== 'pong') {
      throw new InstanceError(t('err.notErpnext'));
    }
    return new URL(res.url || origin).origin;
  } catch (err) {
    if (err instanceof InstanceError) throw err;
    if (err.name === 'AbortError') throw new InstanceError(t('err.timeout'));
    throw new InstanceError(t('err.unreachable', { origin }));
  } finally {
    clearTimeout(timer);
  }
}

async function resolveInstance(input) {
  return checkInstance(normalizeUrl(input));
}

module.exports = { resolveInstance, normalizeUrl, InstanceError };
