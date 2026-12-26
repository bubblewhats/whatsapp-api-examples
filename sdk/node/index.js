// BubbleWhats SDK for Node.js 18+ (no dependencies).
// Docs: https://app.bubblewhats.com/documentation
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';

const spec = JSON.parse(readFileSync(new URL('./endpoints.json', import.meta.url), 'utf8'));
const APP_URL = 'https://app.bubblewhats.com';

export class BubbleWhatsError extends Error {
  constructor(message, { status, body } = {}) {
    super(message);
    this.name = 'BubbleWhatsError';
    this.status = status;
    this.body = body;
  }
}

async function request(fetchImpl, url, method, headers, params, timeout) {
  const init = { method, headers: { ...headers }, signal: AbortSignal.timeout(timeout) };
  let target = url;
  if (method === 'GET') {
    const query = new URLSearchParams(Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)]));
    if ([...query].length) target += '?' + query;
  } else {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(params ?? {});
  }
  const response = await fetchImpl(target, init);
  const text = await response.text();
  let body;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!response.ok || (body && typeof body === 'object' && body.status === false)) {
    const detail = body && typeof body === 'object' ? (body.response ?? body.error ?? body.message) : body;
    throw new BubbleWhatsError(`${method} ${new URL(url).pathname} failed (${response.status})${detail ? ': ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`,
      { status: response.status, body });
  }
  return body;
}

/** Client for one connected number (device). */
export class BubbleWhats {
  /**
   * @param {{ id: string|number, token: string, baseUrl?: string, timeout?: number, fetch?: typeof fetch }} options
   */
  constructor({ id, token, baseUrl, timeout = 60_000, fetch: fetchImpl = globalThis.fetch } = {}) {
    if (!token || (!id && !baseUrl)) throw new TypeError('BubbleWhats needs { id, token }');
    this.baseUrl = (baseUrl ?? `https://${id}.bubblewhats.com`).replace(/\/+$/, '');
    this.token = token;
    this.timeout = timeout;
    this.fetch = fetchImpl;
  }

  /** Calls any route of the device API, e.g. call('POST', '/send-message', { jid, message }). */
  call(method, path, params) {
    return request(this.fetch, this.baseUrl + path, method.toUpperCase(), { Authorization: this.token }, params, this.timeout);
  }
}
for (const { name, method, path } of spec.device) {
  Object.defineProperty(BubbleWhats.prototype, name, { value: function (params) { return this.call(method, path, params); }, writable: true, configurable: true });
}

/** Account-level calls with the Plan Token: list, create, restart and delete numbers. */
export class BubbleWhatsAccount {
  constructor({ planToken, baseUrl = APP_URL, timeout = 60_000, fetch: fetchImpl = globalThis.fetch } = {}) {
    if (!planToken) throw new TypeError('BubbleWhatsAccount needs { planToken }');
    this.planToken = planToken;
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.timeout = timeout;
    this.fetch = fetchImpl;
  }
  call(path, params) {
    return request(this.fetch, this.baseUrl + path, 'POST', {}, { planToken: this.planToken, ...params }, this.timeout);
  }
}
for (const { name, path } of spec.account) {
  Object.defineProperty(BubbleWhatsAccount.prototype, name, { value: function (params) { return this.call(path, params); }, writable: true, configurable: true });
}

const header = (headers, name) => {
  if (typeof headers?.get === 'function') return headers.get(name) ?? undefined;
  const key = Object.keys(headers ?? {}).find(k => k.toLowerCase() === name.toLowerCase());
  const value = key ? headers[key] : undefined;
  return Array.isArray(value) ? value[0] : value;
};

/**
 * Checks a signed webhook (X-BubbleWhats-Signature). Pass the raw body exactly as received.
 * Returns true when the signature matches and the timestamp is within `tolerance` seconds.
 */
export function verifyWebhook({ secret, headers, body, tolerance = 300, now = Date.now() }) {
  const timestamp = header(headers, 'x-bubblewhats-timestamp');
  const signature = header(headers, 'x-bubblewhats-signature');
  if (!secret || !timestamp || !signature) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > tolerance) return false;
  const raw = Buffer.isBuffer(body) ? body.toString('utf8') : String(body ?? '');
  const expected = 'sha256=' + createHmac('sha256', secret).update(`${timestamp}.${raw}`).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(String(signature));
  return a.length === b.length && timingSafeEqual(a, b);
}

export const endpoints = spec;
export default BubbleWhats;
